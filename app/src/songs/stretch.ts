/**
 * Practice-grade time-stretch + pitch-shift engine (WSOLA with resampled grains).
 * Pure and DOM-free so it can run in a ScriptProcessor, a worklet or Node.
 *
 *  - rate  (0.25..2): playback speed with pitch preserved
 *  - pitch (semitones): transposition with speed preserved
 * At rate 1 and pitch 0 the source is copied straight through (bit-exact apart from loop fades).
 */
const GRAIN = 2048
const HOP = GRAIN / 2
const SEARCH = 384 // +/- source samples around the nominal grain start
const SEARCH_STEP = 4
const TMPL = 256

export class StretchEngine {
  private ch: Float32Array[]
  private mono: Float32Array
  readonly sr: number
  readonly length: number
  private rate = 1
  private pitch = 1
  private semis = 0
  private direct = true
  private pos = 0 // direct mode (source samples) or nominal grain start (wsola)
  private prevStart = 0
  private tmplValid = false
  private acc: Float32Array[]
  private ready: Float32Array[]
  private rd = 0
  private wr = 0
  private loop: { a: number; b: number } | null = null
  private win = new Float32Array(GRAIN)
  private fadeIn = 0
  private beats: number[] = []
  private clickOn = false
  private clickLeft = 0
  private clickPhase = 0
  private done = false
  private tmpl = new Float32Array(TMPL)

  constructor(channels: Float32Array[], sr: number) {
    this.ch = channels
    this.sr = sr
    this.length = channels[0].length
    this.mono = channels.length === 1 ? channels[0] : channels[0].map((v, i) => (v + channels[1][i]) * 0.5)
    this.acc = channels.map(() => new Float32Array(GRAIN))
    this.ready = channels.map(() => new Float32Array(GRAIN * 12))
    for (let i = 0; i < GRAIN; i++) this.win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / GRAIN)
  }

  get channels() { return this.ch.length }
  get ended() { return this.done }

  /* ---- control ---- */
  setRate(r: number) { this.rate = Math.max(0.25, Math.min(2, r)); this.updateMode() }
  setPitchSemis(s: number) { this.semis = s; this.pitch = Math.pow(2, s / 12); this.updateMode() }
  setLoop(a: number | null, b?: number) {
    this.loop = a === null || b === undefined || b <= a ? null : { a: Math.max(0, Math.floor(a * this.sr)), b: Math.min(this.length, Math.floor(b * this.sr)) }
  }
  setBeats(b: number[]) { this.beats = b }
  setClick(on: boolean) { this.clickOn = on }

  /** Source position in seconds as heard at the next output sample. */
  position(): number {
    if (this.direct) return this.pos / this.sr
    return Math.max(0, this.pos - (this.wr - this.rd) * this.rate) / this.sr
  }
  seek(sec: number) {
    this.resetAt(Math.max(0, Math.min(this.length - 1, Math.floor(sec * this.sr))))
  }

  private resetAt(samples: number) {
    this.pos = samples
    this.rd = this.wr = 0
    this.acc.forEach((a) => a.fill(0))
    this.tmplValid = false
    this.done = false
    this.fadeIn = 64
  }

  private updateMode() {
    const wantDirect = this.rate === 1 && this.semis === 0
    if (wantDirect === this.direct) return
    const p = this.position() * this.sr
    this.direct = wantDirect
    this.resetAt(Math.floor(p))
  }

  /* ---- processing ---- */
  /** Fill `outs` (one array per channel) with `n` samples. Returns the song position at the block start (seconds). */
  process(outs: Float32Array[], n: number): number {
    const startPos = this.position()
    if (this.direct) this.processDirect(outs, n)
    else {
      while (this.wr - this.rd < n && !this.done) this.grain()
      const avail = Math.min(n, this.wr - this.rd)
      for (let c = 0; c < outs.length; c++) {
        const src = this.ready[Math.min(c, this.ready.length - 1)]
        const o = outs[c]
        for (let i = 0; i < avail; i++) o[i] = src[this.rd + i]
        for (let i = avail; i < n; i++) o[i] = 0
      }
      this.rd += avail
      if (this.rd > 0 && this.rd === this.wr) this.rd = this.wr = 0
      else if (this.rd > GRAIN * 8) {
        for (const r of this.ready) r.copyWithin(0, this.rd, this.wr)
        this.wr -= this.rd
        this.rd = 0
      }
      if (this.done && this.wr - this.rd <= 0) this.endFlag = true
    }
    if (this.clickOn && this.beats.length) this.mixClicks(outs, n, startPos)
    return startPos
  }
  private endFlag = false
  get finished() { return this.endFlag }
  clearFinished() { this.endFlag = false }

  private processDirect(outs: Float32Array[], n: number) {
    const loop = this.loop
    for (let i = 0; i < n; i++) {
      let g = 1
      if (loop && this.pos >= loop.b) {
        this.pos = loop.a
        this.fadeIn = 96
      }
      if (loop && this.pos < loop.b && loop.b - this.pos < 96) g = (loop.b - this.pos) / 96
      if (this.fadeIn > 0) {
        g *= 1 - this.fadeIn / 96
        this.fadeIn--
      }
      if (this.pos >= this.length) {
        for (let c = 0; c < outs.length; c++) outs[c][i] = 0
        this.endFlag = true
        continue
      }
      const p = this.pos
      for (let c = 0; c < outs.length; c++) outs[c][i] = this.ch[Math.min(c, this.ch.length - 1)][p] * g
      this.pos++
    }
  }

  private grain() {
    const p = this.pitch
    const loop = this.loop
    if (loop && this.pos >= loop.b) {
      this.pos = loop.a + (this.pos - loop.b)
      this.tmplValid = false
    }
    if (this.pos >= this.length) {
      this.done = true
      // flush remaining overlap tail
      this.pushAcc()
      return
    }
    let start = this.pos
    if (this.tmplValid) {
      const T = this.prevStart + HOP * p
      const m = this.mono
      const step = SEARCH_STEP * p
      let te = 0
      for (let i = 0; i < TMPL; i++) {
        const idx = Math.round(T + i * step)
        const v = idx >= 0 && idx < m.length ? m[idx] : 0
        this.tmpl[i] = v
        te += v * v
      }
      if (te > 1e-8) {
        let best = -Infinity
        let bestD = 0
        for (let d = -SEARCH; d <= SEARCH; d += SEARCH_STEP) {
          const c0 = this.pos + d
          let dot = 0
          let e = 1e-9
          for (let i = 0; i < TMPL; i += 2) {
            const idx = Math.round(c0 + i * step)
            const v = idx >= 0 && idx < m.length ? m[idx] : 0
            dot += this.tmpl[i] * v
            e += v * v
          }
          const sc = dot / Math.sqrt(e)
          if (sc > best) { best = sc; bestD = d }
        }
        start = this.pos + bestD
      }
    }
    for (let c = 0; c < this.acc.length; c++) {
      const src = this.ch[c]
      const a = this.acc[c]
      for (let i = 0; i < GRAIN; i++) {
        const x = start + i * p
        const k = Math.floor(x)
        let v = 0
        if (k >= 0 && k + 1 < src.length) {
          const f = x - k
          v = src[k] * (1 - f) + src[k + 1] * f
        }
        a[i] += v * this.win[i]
      }
    }
    this.prevStart = start
    this.tmplValid = true
    this.pos += HOP * this.rate
    this.pushAcc()
  }

  private pushAcc() {
    if (this.wr + HOP > this.ready[0].length) {
      for (const r of this.ready) r.copyWithin(0, this.rd, this.wr)
      this.wr -= this.rd
      this.rd = 0
    }
    for (let c = 0; c < this.acc.length; c++) {
      const a = this.acc[c]
      this.ready[c].set(a.subarray(0, HOP), this.wr)
      a.copyWithin(0, HOP)
      a.fill(0, GRAIN - HOP)
    }
    this.wr += HOP
    if (this.fadeIn > 0) {
      // soft re-entry after a seek or loop wrap
      const n = Math.min(HOP, 256)
      for (const r of this.ready) for (let i = 0; i < n; i++) r[this.wr - HOP + i] *= i / n
      this.fadeIn = 0
    }
  }

  private mixClicks(outs: Float32Array[], n: number, startPos: number) {
    const rate = this.direct ? 1 : this.rate
    const endPos = startPos + (n / this.sr) * rate
    // binary search first beat >= startPos
    let lo = 0
    let hi = this.beats.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.beats[mid] < startPos) lo = mid + 1
      else hi = mid
    }
    const starts: number[] = []
    for (let i = lo; i < this.beats.length && this.beats[i] < endPos; i++) {
      const off = Math.floor(((this.beats[i] - startPos) / rate) * this.sr)
      if (off >= 0 && off < n && (endPos - startPos) < 1) starts.push(off)
    }
    const len = Math.floor(this.sr * 0.03)
    let si = 0
    for (let i = 0; i < n; i++) {
      if (si < starts.length && starts[si] === i) {
        this.clickLeft = len
        this.clickPhase = 0
        si++
      }
      if (this.clickLeft > 0) {
        const env = this.clickLeft / len
        const v = 0.3 * env * env * Math.sin(this.clickPhase)
        this.clickPhase += (2 * Math.PI * 1600) / this.sr
        for (let c = 0; c < outs.length; c++) outs[c][i] += v
        this.clickLeft--
      }
    }
  }
}
