/* Synthesis for Indian classical sounds. Every function takes the context and the destination node so
   it can run live or in an OfflineAudioContext (used by the audit to measure pitch). */
import { SWARASTHANAS, swaraRatio, type Intonation } from './theory'

const FLOOR = 0.0001

/* ---------------- shared helpers ---------------- */
const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()
function noiseBuf(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx)
  if (!b) {
    b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate)
    const d = b.getChannelData(0)
    let s = 12345
    for (let i = 0; i < d.length; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      d[i] = (s / 4294967296) * 2 - 1
    }
    noiseCache.set(ctx, b)
  }
  return b
}

function noiseBurst(ctx: BaseAudioContext, dest: AudioNode, t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf(ctx)
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.setValueAtTime(FLOOR, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.001)
  g.gain.exponentialRampToValueAtTime(FLOOR, t + dur)
  src.connect(f).connect(g).connect(dest)
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.02)
}

function partial(ctx: BaseAudioContext, dest: AudioNode, t: number, hz: number, gain: number, decay: number, bendFrom = 1, bendTime = 0.03) {
  const o = ctx.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(hz * bendFrom, t)
  if (bendFrom !== 1) o.frequency.exponentialRampToValueAtTime(hz, t + bendTime)
  const g = ctx.createGain()
  g.gain.setValueAtTime(FLOOR, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.002)
  g.gain.exponentialRampToValueAtTime(FLOOR, t + decay)
  o.connect(g).connect(dest)
  o.start(t)
  o.stop(t + decay + 0.03)
}

/* ---------------- tabla ---------------- */
export interface TablaOpts {
  /** Sa in Hz: the dayan is tuned to it. */
  saHz: number
  /** Output level 0..1. */
  gain?: number
  /** Bayan fundamental (default 0.75 * Sa, never below 70 Hz). */
  bayanHz?: number
}

type Stroke = 'na' | 'tin' | 'ta' | 'ti' | 'ra' | 'tu' | 'dhi' | 'ge' | 'ke' | 'kat'

/** Dayan harmonics sit near 1:2:3 on a tuned drum; ringing strokes keep more of them for longer. */
function dayanStroke(ctx: BaseAudioContext, dest: AudioNode, t: number, f: number, kind: 'na' | 'tin' | 'ta' | 'ti' | 'ra' | 'tu' | 'dhi', g: number) {
  const spec = {
    na: { parts: [[1, 1], [2, 0.5], [3, 0.28]], decay: 0.5, bend: 1.012, click: 0.32 },
    tin: { parts: [[1, 1], [2, 0.7], [3, 0.38], [4, 0.16]], decay: 1.2, bend: 1.006, click: 0.18 },
    ta: { parts: [[1, 0.8], [2, 0.4], [3, 0.5]], decay: 0.14, bend: 1.02, click: 0.55 },
    ti: { parts: [[1, 0.7], [3, 0.4]], decay: 0.1, bend: 1.02, click: 0.45 },
    ra: { parts: [[1, 0.55], [2, 0.3], [3, 0.2]], decay: 0.09, bend: 1.015, click: 0.3 },
    tu: { parts: [[1, 1], [2, 0.22]], decay: 0.32, bend: 1, click: 0.04 },
    dhi: { parts: [[1, 1], [2, 0.6], [3, 0.3]], decay: 0.7, bend: 1.008, click: 0.2 },
  }[kind]
  for (const [m, a] of spec.parts) partial(ctx, dest, t, f * m, g * 0.34 * a, spec.decay / (1 + (m - 1) * 0.25), spec.bend)
  noiseBurst(ctx, dest, t, 0.012, g * spec.click * 0.5, 'bandpass', Math.min(5000, f * 12), 1.4)
}

/** Bayan: a bass note with a downward glide, plus a soft thud of noise. */
function bayanStroke(ctx: BaseAudioContext, dest: AudioNode, t: number, bh: number, g: number, kind: 'ge' | 'ke' | 'kat', long = 1) {
  if (kind === 'ge') {
    partial(ctx, dest, t, bh, g * 0.6, 0.55 * long, 1.45, 0.14)
    partial(ctx, dest, t, bh * 2.02, g * 0.12, 0.2, 1.3, 0.1)
    noiseBurst(ctx, dest, t, 0.02, g * 0.22, 'lowpass', 320, 0.7)
  } else {
    const f = kind === 'ke' ? 1400 : 2300
    noiseBurst(ctx, dest, t, kind === 'ke' ? 0.075 : 0.05, g * 0.55, 'bandpass', f, 1.1)
    partial(ctx, dest, t, bh * 1.8, g * 0.18, 0.05)
  }
}

const ALIASES: Record<string, string> = {
  tha: 'dha', ka: 'ke', ki: 'ke', mi: 'na', jo: 'tin', ju: 'tin', nu: 'na', dhet: 'dha', ghe: 'ge', kra: 'kat',
}

/** Bols the synth understands. */
export const TABLA_BOLS = ['dha', 'dhin', 'dhi', 'na', 'tin', 'ta', 'ti', 'tu', 'ge', 'ke', 'kat', 'tirakita', 'dhage'] as const

/** Play one bol (case-insensitive) starting at `when`; `dur` is the slot it fills (used by compound bols). */
export function playBol(ctx: BaseAudioContext, dest: AudioNode, bol: string, when: number, dur: number, o: TablaOpts): void {
  let key = bol.toLowerCase()
  key = ALIASES[key] ?? key
  const g = o.gain ?? 0.8
  const f = o.saHz
  const bh = o.bayanHz ?? Math.max(70, o.saHz * 0.75)
  const d = (st: Exclude<Stroke, 'ge' | 'ke' | 'kat'>, at: number, gg = g) => dayanStroke(ctx, dest, at, f, st, gg)
  const b = (st: 'ge' | 'ke' | 'kat', at: number, gg = g, long = 1) => bayanStroke(ctx, dest, at, bh, gg, st, long)
  switch (key) {
    case 'dha': d('na', when); b('ge', when, g * 0.95); break
    case 'dhin': d('tin', when, g * 0.9); b('ge', when, g * 0.95, 1.4); break
    case 'dhi': d('dhi', when, g * 0.9); b('ge', when, g * 0.8); break
    case 'na': d('na', when); break
    case 'tin': d('tin', when); break
    case 'ta': d('ta', when); break
    case 'ti': d('ti', when, g * 0.85); break
    case 'tu': d('tu', when, g * 0.8); break
    case 'ge': b('ge', when, g * 1.1, 1.2); break
    case 'ke': b('ke', when); break
    case 'kat': b('kat', when); break
    case 'dhage': d('na', when); b('ge', when, g * 0.95); b('ge', when + dur * 0.5, g * 0.7); break
    case 'tirakita': {
      const q = dur / 4
      d('ti', when, g * 0.75)
      d('ra', when + q, g * 0.6)
      b('ke', when + 2 * q, g * 0.7)
      d('ta', when + 3 * q, g * 0.8)
      break
    }
    default: d('na', when)
  }
}

/* ---------------- reed timbre (harmonium, shruti box) ---------------- */
const waveCache = new WeakMap<BaseAudioContext, PeriodicWave>()
/** A reed-like harmonic spectrum: strong fundamental, nasal odd partials, slow roll-off. */
function reedWave(ctx: BaseAudioContext): PeriodicWave {
  let w = waveCache.get(ctx)
  if (!w) {
    const N = 24
    const real = new Float32Array(N + 1)
    const imag = new Float32Array(N + 1)
    for (let k = 1; k <= N; k++) imag[k] = (1 / Math.pow(k, 1.05)) * (k % 2 === 1 ? 1 : 0.62)
    w = ctx.createPeriodicWave(real, imag, { disableNormalization: false })
    waveCache.set(ctx, w)
  }
  return w
}

export interface ReedHandle {
  /** Release now (or at `at`, an absolute context time). */
  stop(at?: number): void
}

/** Two slightly detuned reed oscillators (+-0.7 cents) through a soft low-pass with a gentle bellows envelope. */
export function harmoniumNote(ctx: BaseAudioContext, dest: AudioNode, hz: number, when: number, o: { gain?: number; attack?: number; release?: number } = {}): ReedHandle {
  const gain = o.gain ?? 0.3
  const attack = o.attack ?? 0.07
  const release = o.release ?? 0.14
  const out = ctx.createGain()
  out.gain.setValueAtTime(FLOOR, when)
  out.gain.linearRampToValueAtTime(gain, when + attack)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = Math.min(6500, hz * 9)
  lp.Q.value = 0.4
  lp.connect(out).connect(dest)
  const oscs: OscillatorNode[] = []
  for (const det of [0.7, -0.7]) {
    const os = ctx.createOscillator()
    os.setPeriodicWave(reedWave(ctx))
    os.frequency.value = hz
    os.detune.value = det
    const g = ctx.createGain()
    g.gain.value = 0.5
    os.connect(g).connect(lp)
    os.start(when)
    oscs.push(os)
  }
  // bellows: a very slow breath on the level
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.35
  const depth = ctx.createGain()
  depth.gain.value = gain * 0.04
  lfo.connect(depth).connect(out.gain)
  lfo.start(when)
  oscs.push(lfo)
  let done = false
  return {
    stop(at) {
      if (done) return
      done = true
      const t = Math.max(at ?? ctx.currentTime, when + attack)
      out.gain.cancelScheduledValues(t)
      out.gain.setValueAtTime(gain, t)
      out.gain.linearRampToValueAtTime(FLOOR, t + release)
      oscs.forEach((x) => x.stop(t + release + 0.03))
      oscs[0].onended = () => { out.disconnect(); lp.disconnect() }
    },
  }
}

/* ---------------- shruti box / reed drone ---------------- */
export interface DroneVoice { hz: number; gain: number }
export interface ReedDrone {
  stop(at?: number): void
  setVolume(v: number): void
  /** 0 = soft and round, 1 = bright reed. */
  setBlend(b: number): void
}

export function startReedDrone(ctx: BaseAudioContext, dest: AudioNode, voices: DroneVoice[], o: { volume?: number; blend?: number; when?: number } = {}): ReedDrone {
  const when = o.when ?? ctx.currentTime
  let volume = o.volume ?? 0.7
  const master = ctx.createGain()
  master.gain.setValueAtTime(FLOOR, when)
  master.gain.linearRampToValueAtTime(volume * 0.35, when + 0.9)
  master.connect(dest)
  const reedGains: GainNode[] = []
  const softGains: GainNode[] = []
  const oscs: OscillatorNode[] = []
  const blend0 = o.blend ?? 0.6
  voices.forEach((v, i) => {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = Math.min(5500, v.hz * 8)
    lp.connect(master)
    // reed pair, detuned apart
    for (const det of [-0.8, 0.8]) {
      const os = ctx.createOscillator()
      os.setPeriodicWave(reedWave(ctx))
      os.frequency.value = v.hz
      os.detune.value = det
      const g = ctx.createGain()
      g.gain.value = v.gain * 0.5 * blend0
      os.connect(g).connect(lp)
      os.start(when)
      oscs.push(os)
      reedGains.push(g)
    }
    // soft sine body
    const so = ctx.createOscillator()
    so.type = 'sine'
    so.frequency.value = v.hz
    const sg = ctx.createGain()
    sg.gain.value = v.gain * 0.5 * (1 - blend0 * 0.6)
    so.connect(sg).connect(master)
    so.start(when)
    oscs.push(so)
    softGains.push(sg)
    // each voice breathes at its own very slow rate
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.11 + i * 0.037
    const dg = ctx.createGain()
    dg.gain.value = v.gain * 0.02
    lfo.connect(dg).connect(sg.gain)
    lfo.start(when)
    oscs.push(lfo)
  })
  const voiceGain = (i: number) => voices[i].gain
  let stopped = false
  return {
    stop(at) {
      if (stopped) return
      stopped = true
      const t = at ?? ctx.currentTime
      master.gain.cancelScheduledValues(t)
      master.gain.setValueAtTime(master.gain.value, t)
      master.gain.linearRampToValueAtTime(FLOOR, t + 0.5)
      oscs.forEach((x) => x.stop(t + 0.55))
      oscs[0].onended = () => master.disconnect()
    },
    setVolume(v) {
      volume = v
      master.gain.setTargetAtTime(Math.max(FLOOR, v * 0.35), ctx.currentTime, 0.06)
    },
    setBlend(b) {
      reedGains.forEach((g, k) => g.gain.setTargetAtTime(voiceGain(Math.floor(k / 2)) * 0.5 * b, ctx.currentTime, 0.06))
      softGains.forEach((g, i) => g.gain.setTargetAtTime(voiceGain(i) * 0.5 * (1 - b * 0.6), ctx.currentTime, 0.06))
    },
  }
}

export type ShrutiMode = 'sapa' | 'sama' | 'sani' | 'sa'
export const SHRUTI_MODES: { id: ShrutiMode; label: string; note: string }[] = [
  { id: 'sapa', label: 'Sa Pa', note: 'Pa a perfect fifth above Sa. The default for most ragas.' },
  { id: 'sama', label: 'Sa Ma', note: 'Ma a fourth above Sa, for ragas that leave out Pa.' },
  { id: 'sani', label: 'Sa Ni', note: 'Ni just below Sa, for ragas such as Marwa.' },
  { id: 'sa', label: 'Sa only', note: 'Just Sa in three octaves.' },
]

/** Ratios (to the madhya Sa) and levels of the shruti box reeds. Pa is exactly 3/2 in just intonation. */
export function shrutiVoices(mode: ShrutiMode, intonation: Intonation = 'just'): { ratio: number; gain: number; name: string }[] {
  const r = (semi: number) => swaraRatio(semi, intonation)
  const base = [
    { ratio: 0.5, gain: 0.9, name: 'Sa (lower)' },
    { ratio: 1, gain: 1, name: 'Sa' },
  ]
  const top = { ratio: 2, gain: 0.4, name: "Sa (upper)" }
  if (mode === 'sapa') return [...base, { ratio: r(7), gain: 0.8, name: SWARASTHANAS[7].name }, top]
  if (mode === 'sama') return [...base, { ratio: r(5), gain: 0.8, name: SWARASTHANAS[5].name }, top]
  if (mode === 'sani') return [{ ratio: r(11) / 2, gain: 0.8, name: 'Ni (lower)' }, ...base, top]
  return [...base, top]
}

export function startShrutiBox(ctx: BaseAudioContext, dest: AudioNode, o: { saHz: number; mode: ShrutiMode; intonation?: Intonation; volume?: number; blend?: number; when?: number }): ReedDrone {
  const voices = shrutiVoices(o.mode, o.intonation ?? 'just').map((v) => ({ hz: o.saHz * v.ratio, gain: v.gain }))
  return startReedDrone(ctx, dest, voices, o)
}

/* ---------------- Karplus-Strong string ---------------- */
export interface KSOpts {
  /** Time for the string to fall 60 dB, seconds (default 5). */
  ring?: number
  /** 0..1: how bright the pluck is (default 0.6). */
  bright?: number
  /** Pluck position along the string, 0..0.5 (default 0.18). */
  position?: number
  seed?: number
}

/**
 * Karplus-Strong plucked string with fractional-delay tuning: the loop is an integer delay line, a
 * two-point averaging low-pass (half a sample of delay) and a first-order all-pass that supplies the remaining
 * fraction, so pitch is accurate across the range, not quantised to whole samples.
 */
export function ksSamples(sr: number, hz: number, dur: number, o: KSOpts = {}): Float32Array {
  const L = sr / hz
  const N = Math.max(2, Math.floor(L - 1)) // all-pass delay lands in [0.5, 1.5)
  const dap = L - 0.5 - N
  const c = (1 - dap) / (1 + dap)
  const ring = o.ring ?? 5
  const loopGain = Math.pow(10, (-3 * (L / sr)) / ring)
  const bright = o.bright ?? 0.6
  const buf = new Float32Array(N)
  let s = ((o.seed ?? 1) * 2654435761) >>> 0
  let prev = 0
  let mean = 0
  for (let i = 0; i < N; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    const nz = (s / 4294967296) * 2 - 1
    prev = prev * (1 - bright) + nz * bright
    buf[i] = prev
    mean += prev
  }
  mean /= N
  const P = Math.max(1, Math.floor(N * (o.position ?? 0.18)))
  const tmp = new Float32Array(N)
  for (let i = 0; i < N; i++) tmp[i] = buf[i] - mean - 0.6 * (buf[(i + N - P) % N] - mean)
  buf.set(tmp)
  let peak = 0
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(buf[i]))
  for (let i = 0; i < N; i++) buf[i] /= peak || 1
  const n = Math.floor(sr * dur)
  const out = new Float32Array(n)
  let idx = 0
  let prevD = buf[0]
  let apX = 0
  let apY = 0
  for (let i = 0; i < n; i++) {
    const d = buf[idx]
    const lp = 0.5 * (d + prevD) * loopGain
    prevD = d
    const y = c * lp + apX - c * apY
    apX = lp
    apY = y
    buf[idx] = y
    out[i] = d
    idx++
    if (idx >= N) idx = 0
  }
  const fade = Math.min(n, Math.floor(sr * 0.06))
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade
  return out
}

/** Play a plucked string (swarmandal, sitar-like) at `when`. Returns the source so it can be stopped. */
export function playPluck(ctx: BaseAudioContext, dest: AudioNode, hz: number, when: number, o: KSOpts & { gain?: number; dur?: number } = {}): AudioBufferSourceNode {
  const dur = o.dur ?? 4
  const samples = ksSamples(ctx.sampleRate, hz, dur, o)
  const ab = ctx.createBuffer(1, samples.length, ctx.sampleRate)
  ab.getChannelData(0).set(samples)
  const src = ctx.createBufferSource()
  src.buffer = ab
  const g = ctx.createGain()
  g.gain.value = o.gain ?? 0.35
  src.connect(g).connect(dest)
  src.start(when)
  src.onended = () => { src.disconnect(); g.disconnect() }
  return src
}
