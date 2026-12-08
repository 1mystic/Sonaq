/* Web Audio tanpura: plucked strings with a "jawari" bloom (upper partials swell after the attack),
   plus a plain sustained drone and a single-note reed tone for the pitch pipe. */
import { getAudioContext, getMasterGain } from '@/audio'
import { swaraRatio, type Intonation } from '@/audio/indian/theory'

export type TanpuraPattern = 'pa' | 'ma' | 'ni'
/** `first` is the just ratio of the first string to the madhya Sa. Pa (lower octave) is 3/4, which is exactly 3:2 against the
    lowest Sa string (1/2): the perfect fifth the tanpura is built on. Ma (lower) is 2/3 and Ni (lower) is 15/16. */
export const PATTERNS: { id: TanpuraPattern; label: string; first: number; name: string; semi: number }[] = [
  { id: 'pa', label: 'Pa Sa Sa Sa', first: 3 / 4, name: 'Pa', semi: 7 },
  { id: 'ma', label: 'Ma Sa Sa Sa', first: 2 / 3, name: 'Ma', semi: 5 },
  { id: 'ni', label: 'Ni Sa Sa Sa', first: 15 / 16, name: 'Ni', semi: 11 },
]

export const saHz = (midi: number, a4 = 440) => a4 * Math.pow(2, (midi - 69) / 12)

/** Ratios of the four strings to the madhya Sa: [first, Sa, Sa, low Sa]. Just by default; equal uses the 12-tone ratio. */
export function tanpuraRatios(pattern: TanpuraPattern, intonation: Intonation = 'just'): number[] {
  const p = PATTERNS.find((x) => x.id === pattern)!
  const first = intonation === 'just' ? p.first : swaraRatio(p.semi, 'equal') / 2
  return [first, 1, 1, 0.5]
}

/** Pluck one tanpura string. `ctx` defaults to the live context, so the audit can render it offline. */
export function pluck(freq: number, when: number, gain: number, out: AudioNode, ctx: BaseAudioContext = getAudioContext()) {
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = Math.min(6000, freq * 14)
  lp.connect(out)
  const nodes: AudioNode[] = [lp]
  const N = 10
  const dur = 6
  for (let k = 1; k <= N; k++) {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = freq * k
    o.detune.value = (k % 2 ? 1 : -1) * k * 0.6
    const g = ctx.createGain()
    const peak = (gain * (k === 1 ? 1 : 0.9)) / Math.pow(k, 0.85)
    const swell = k > 2 ? 0.12 + k * 0.05 : 0.005 // jawari: harmonics bloom after the initial pluck
    g.gain.setValueAtTime(0.0001, when)
    g.gain.linearRampToValueAtTime(peak * (k > 2 ? 0.4 : 1), when + 0.012)
    g.gain.linearRampToValueAtTime(peak, when + swell + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur / (1 + k * 0.12))
    o.connect(g).connect(lp)
    o.start(when)
    o.stop(when + dur)
    nodes.push(o, g)
  }
  if (ctx instanceof AudioContext) setTimeout(() => nodes.forEach((n) => n.disconnect()), (when - ctx.currentTime + dur + 0.3) * 1000)
}

export interface TanpuraState {
  sa: number // midi of Sa (madhya)
  pattern: TanpuraPattern
  tempo: number // plucks per minute
  volume: number // 0..1
  a4?: number // reference pitch, default 440
  intonation?: Intonation // default just
  mode: 'tanpura' | 'sustain'
}

export interface Tanpura {
  start(): void
  stop(): void
  set(p: Partial<TanpuraState>): void
  isRunning(): boolean
}

export function createTanpura(initial: TanpuraState): Tanpura {
  let s = { ...initial }
  let running = false
  let timer: ReturnType<typeof setInterval> | undefined
  let bus: GainNode | null = null
  let next = 0
  let idx = 0
  let sustain: { stop: () => void; setVolume: (v: number) => void } | null = null

  const ratios = () => tanpuraRatios(s.pattern, s.intonation ?? 'just')
  const hz = () => saHz(s.sa, s.a4 ?? 440)
  const tick = () => {
    const ctx = getAudioContext()
    while (next < ctx.currentTime + 0.25) {
      const r = ratios()[idx % 4]
      pluck(hz() * r, next, 0.22, bus!)
      // classic tanpura rhythm: three evenly spaced plucks, then a longer rest before the cycle repeats
      next += (60 / s.tempo) * (idx % 4 === 3 ? 1.6 : 1)
      idx++
    }
  }
  const startSustain = () => {
    const ctx = getAudioContext()
    const out = ctx.createGain()
    out.gain.value = 0
    out.gain.linearRampToValueAtTime(s.volume * 0.5, ctx.currentTime + 0.8)
    out.connect(getMasterGain())
    const oscs: OscillatorNode[] = []
    const first = ratios()[0]
    const parts: [number, number][] = [[first, 0.5], [1, 0.8], [0.5, 0.9], [2, 0.12]]
    for (const [r, g] of parts) {
      for (const type of ['sine', 'triangle'] as OscillatorType[]) {
        const o = ctx.createOscillator()
        o.type = type
        o.frequency.value = hz() * r
        const og = ctx.createGain()
        og.gain.value = g * (type === 'sine' ? 0.7 : 0.25)
        o.connect(og).connect(out)
        o.start()
        oscs.push(o)
      }
    }
    return {
      stop: () => {
        const t = ctx.currentTime
        out.gain.cancelScheduledValues(t)
        out.gain.setValueAtTime(out.gain.value, t)
        out.gain.linearRampToValueAtTime(0, t + 0.4)
        oscs.forEach((o) => o.stop(t + 0.45))
        setTimeout(() => out.disconnect(), 600)
      },
      setVolume: (v: number) => out.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.05),
    }
  }
  const begin = () => {
    const ctx = getAudioContext()
    void ctx.resume()
    if (s.mode === 'sustain') { sustain = startSustain(); return }
    bus = ctx.createGain()
    bus.gain.value = s.volume
    bus.connect(getMasterGain())
    next = ctx.currentTime + 0.08
    idx = 0
    tick()
    timer = setInterval(tick, 50)
  }
  const end = () => {
    if (timer) clearInterval(timer)
    timer = undefined
    sustain?.stop()
    sustain = null
    if (bus) {
      const b = bus
      b.gain.setTargetAtTime(0, getAudioContext().currentTime, 0.12)
      setTimeout(() => b.disconnect(), 800)
      bus = null
    }
  }
  return {
    start() { if (running) return; running = true; begin() },
    stop() { if (!running) return; running = false; end() },
    isRunning: () => running,
    set(p) {
      const prev = s
      s = { ...s, ...p }
      if (!running) return
      if (p.mode && p.mode !== prev.mode) { end(); begin(); return }
      if (s.mode === 'sustain' && (p.sa != null || p.pattern || p.a4 != null || p.intonation)) { end(); begin(); return }
      if (p.volume != null) {
        if (bus) bus.gain.setTargetAtTime(s.volume, getAudioContext().currentTime, 0.05)
        sustain?.setVolume(s.volume)
      }
    },
  }
}

/** A single sustained reed-like tone (pitch pipe / string reference). Returns stop(). */
export function startReedTone(midi: number, a4 = 440): () => void {
  const ctx = getAudioContext()
  void ctx.resume()
  const now = ctx.currentTime
  const f = a4 * Math.pow(2, (midi - 69) / 12)
  const out = ctx.createGain()
  out.gain.setValueAtTime(0, now)
  out.gain.linearRampToValueAtTime(0.28, now + 0.08)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = Math.min(3200, f * 6)
  lp.connect(out).connect(getMasterGain())
  const oscs = (['sawtooth', 'sine'] as OscillatorType[]).map((type, i) => {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = f
    const g = ctx.createGain()
    g.gain.value = i === 0 ? 0.35 : 0.7
    o.connect(g).connect(lp)
    o.start(now)
    return o
  })
  let done = false
  return () => {
    if (done) return
    done = true
    const t = ctx.currentTime
    out.gain.cancelScheduledValues(t)
    out.gain.setValueAtTime(out.gain.value, t)
    out.gain.linearRampToValueAtTime(0, t + 0.15)
    oscs.forEach((o) => o.stop(t + 0.2))
    setTimeout(() => out.disconnect(), 400)
  }
}
