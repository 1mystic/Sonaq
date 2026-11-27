/* Runs inside the page (dev server). Each section returns [{id,name,value,tol,pass,note?}]. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const R = []
const rec = (id, name, value, tol, pass, note) => R.push({ id, name, value: typeof value === 'number' ? Number(value.toFixed(3)) : value, tol, pass: !!pass, note })
const approx = (id, name, got, want, tol, unit = '') => rec(id, name, `${(+got).toFixed(3)}${unit} (want ${(+want).toFixed(3)})`, `+-${tol}${unit}`, Math.abs(got - want) <= tol)
const centsOf = (hz, ref) => 1200 * Math.log2(hz / ref)
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12)
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)

/* ------------- shared signal builders (all pure) ------------- */
function harmonicTone(sr, dur, f0, amps = [1, 0.5, 0.3, 0.15], gain = 0.3, vib = null) {
  const n = Math.floor(sr * dur)
  const out = new Float32Array(n)
  let ph = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    const f = vib ? f0 * Math.pow(2, (vib.cents * Math.sin(2 * Math.PI * vib.rate * t)) / 1200) : f0
    ph += (2 * Math.PI * f) / sr
    let v = 0
    for (let k = 0; k < amps.length; k++) v += amps[k] * Math.sin((k + 1) * ph)
    out[i] = v * gain
  }
  return out
}
function addInto(dst, src, at = 0, g = 1) { for (let i = 0; i < src.length && at + i < dst.length; i++) dst[at + i] += src[i] * g }
function seeded(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) }

/** Records `node` on the audio thread (AudioWorklet, sample exact, no main-thread drops).
    Returns the samples plus `frame0`, the context frame of the first sample, so audio times are absolute. */
const workletReady = new WeakSet()
async function capture(ctx, node, sec, after) {
  if (!workletReady.has(ctx)) {
    const code = `class Rec extends AudioWorkletProcessor {
      constructor() { super(); this.buf = []; this.on = true; this.port.onmessage = () => { this.on = false; this.port.postMessage(this.buf) } }
      process(inputs) { if (this.on && inputs[0][0]) this.buf.push([currentFrame, inputs[0][0].slice()]); return this.on }
    }; registerProcessor('audit-rec', Rec)`
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
    await ctx.audioWorklet.addModule(url)
    workletReady.add(ctx)
  }
  const w = new AudioWorkletNode(ctx, 'audit-rec', { numberOfInputs: 1, numberOfOutputs: 0 })
  node.connect(w)
  after?.()
  const chunks = new Promise((res) => { w.port.onmessage = (e) => res(e.data) })
  await sleep(sec * 1000)
  w.port.postMessage('stop')
  const list = await chunks
  node.disconnect(w)
  const frame0 = list.length ? list[0][0] : 0
  const last = list.length ? list[list.length - 1] : [0, new Float32Array(0)]
  const out = new Float32Array(last[0] + last[1].length - frame0)
  for (const [f, d] of list) out.set(d, f - frame0)
  out.frame0 = frame0
  return out
}

/** High-resolution spectral peak near `near` Hz (Hann, zero padded, parabolic interpolation on dB). */
async function peakHz(x, sr, near, span = 0.04) {
  const { fft } = await import('/src/songs/dsp.ts')
  const N = 65536
  const M = 262144
  const start = Math.max(0, Math.floor(x.length / 2 - N / 2))
  const re = new Float32Array(M)
  const im = new Float32Array(M)
  for (let i = 0; i < N && start + i < x.length; i++) re[i] = x[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))
  fft(re, im)
  const lo = Math.floor((near * (1 - span) * M) / sr)
  const hi = Math.ceil((near * (1 + span) * M) / sr)
  let bk = lo, bm = -1
  const mag = (k) => Math.hypot(re[k], im[k])
  for (let k = lo; k <= hi; k++) { const m = mag(k); if (m > bm) { bm = m; bk = k } }
  const a = Math.log(mag(bk - 1) + 1e-12), b = Math.log(mag(bk) + 1e-12), c = Math.log(mag(bk + 1) + 1e-12)
  const d = 0.5 * (a - c) / (a - 2 * b + c)
  return ((bk + d) * sr) / M
}

/* ============================== 1. PITCH ============================== */
async function pitch() {
  const { startPitch } = await import('/src/audio/pitch.ts')
  const run = async (spec, ms = 1300) => {
    window.__setSignal(spec)
    const frames = []
    const stop = await startPitch((f) => frames.push(f))
    window.__setSignal(spec)
    await sleep(ms)
    stop()
    return frames.slice(Math.floor(frames.length * 0.3))
  }
  const VOICE = [1, 0.7, 0.45, 0.3, 0.2, 0.12]
  for (const f0 of [82, 110, 220, 440, 880]) {
    for (const off of [-25, 0, 25]) {
      const fr = await run({ type: 'harm', f0, cents: off, amps: VOICE })
      const v = fr.filter((f) => f.midi !== null)
      const exp = 69 + 12 * Math.log2((f0 * Math.pow(2, off / 1200)) / 440)
      const err = v.length ? (median(v.map((f) => f.midi)) - exp) * 100 : NaN
      const pct = v.length / fr.length
      rec('pitch', `${f0} Hz ${off >= 0 ? '+' : ''}${off}c voice-like`, `err ${err.toFixed(2)}c, voiced ${(pct * 100).toFixed(0)}%`, '+-5c, voiced>=90%', Math.abs(err) <= 5 && pct >= 0.9)
    }
  }
  // sine too (pure fundamental)
  for (const f0 of [110, 440]) {
    const fr = await run({ type: 'harm', f0, cents: 0, amps: [1] })
    const v = fr.filter((f) => f.midi !== null)
    const err = (median(v.map((f) => f.midi)) - (69 + 12 * Math.log2(f0 / 440))) * 100
    rec('pitch', `${f0} Hz pure sine`, `err ${err.toFixed(2)}c`, '+-5c', Math.abs(err) <= 5)
  }
  // octave errors with strong 2nd harmonic
  for (const f0 of [110, 165, 220]) {
    const fr = await run({ type: 'harm', f0, cents: 0, amps: [0.55, 1, 0.5, 0.3, 0.2] })
    const v = fr.filter((f) => f.midi !== null)
    const exp = 69 + 12 * Math.log2(f0 / 440)
    const octave = v.filter((f) => Math.abs(f.midi - exp) > 6).length
    const err = (median(v.map((f) => f.midi)) - exp) * 100
    rec('pitch', `${f0} Hz strong 2nd harmonic: octave slips`, `${octave}/${v.length} frames off, median err ${err.toFixed(1)}c`, '0 slips', octave === 0 && v.length > 0)
  }
  const sil = await run({ type: 'silence' })
  rec('pitch', 'silence gives null', `${sil.filter((f) => f.midi !== null).length}/${sil.length} voiced`, '0', sil.every((f) => f.midi === null))
  const noi = await run({ type: 'noise', gain: 0.3 })
  const nv = noi.filter((f) => f.midi !== null).length
  rec('pitch', 'white noise gives null', `${nv}/${noi.length} voiced`, '<=5%', nv / noi.length <= 0.05)
  return R
}

/* ============================== 3. SYNTH ============================== */
async function synth() {
  const audio = await import('/src/audio/index.ts')
  const { getAudioContext, getMasterGain, playNote, startDrone, stopAll, noteToMidi } = audio
  const ctx = getAudioContext()
  await ctx.resume()
  const master = getMasterGain()
  const measure = async (start, near, sec = 1.6) => {
    const x = await capture(ctx, master, sec, start)
    return peakHz(x, ctx.sampleRate, near)
  }
  const notes = ['A2', 'A4', 'C4', 'E5', 'G3']
  for (const timbre of ['sine', 'piano']) {
    for (const n of notes) {
      const want = midiHz(noteToMidi(n))
      const hz = await measure(() => playNote(n, 2.0, { timbre, gain: 0.5 }), want)
      rec('synth', `playNote ${n} ${timbre}`, `${centsOf(hz, want).toFixed(2)}c`, '+-1c', Math.abs(centsOf(hz, want)) <= 1)
    }
    stopAll(); await sleep(200)
  }
  // A4 reference is exactly 440
  {
    const hz = await measure(() => playNote('A4', 2.0, { timbre: 'sine' }), 440)
    rec('synth', 'A4 sine == 440 Hz', `${hz.toFixed(3)} Hz`, '+-0.25 Hz (1c)', Math.abs(centsOf(hz, 440)) <= 1)
  }
  // drone fundamental
  {
    let stop
    const want = midiHz(noteToMidi('A3'))
    const hz = await measure(() => { stop = startDrone('A3') }, want, 2.2)
    stop(); await sleep(500)
    rec('synth', 'drone A3 fundamental', `${centsOf(hz, want).toFixed(2)}c`, '+-1c', Math.abs(centsOf(hz, want)) <= 1)
  }
  // pitch pipe (reed tone) with A4 settings, and Tuner string reference with a4Offset
  {
    const { startReedTone } = await import('/src/screens/instruments/tanpura.ts')
    const { a4Offset } = await import('/src/screens/instruments/tunings.ts')
    for (const a4 of [440, 432, 445]) {
      let stop
      const want = a4 * Math.pow(2, (69 - 69) / 12)
      const hz = await measure(() => { stop = startReedTone(69, a4) }, want, 1.8)
      stop(); await sleep(400)
      rec('synth', `pitch pipe A4=${a4}`, `${centsOf(hz, want).toFixed(2)}c`, '+-1c', Math.abs(centsOf(hz, want)) <= 1)
      const midi = noteToMidi('E2')
      const want2 = a4 * Math.pow(2, (midi - 69) / 12)
      const hz2 = await measure(() => playNote(midi + a4Offset(a4), 2.0, { timbre: 'sine' }), want2)
      rec('synth', `tuner string E2 reference, A4=${a4}`, `${centsOf(hz2, want2).toFixed(2)}c`, '+-1c', Math.abs(centsOf(hz2, want2)) <= 1)
    }
  }
  return R
}

/* ============================== 4. METRONOME / TEMPO ============================== */
async function metro() {
  const { createMetronome, getAudioContext, getMasterGain, createTapTempo, tapTempo } = await import('/src/audio/index.ts')
  const ctx = getAudioContext()
  await ctx.resume()
  const sr = ctx.sampleRate
  ;(await import('/src/audio/index.ts')).stopAll()
  await sleep(900) // let tails of earlier sections (reed tone release, piano decay) die out
  for (const bpm of [60, 120, 173]) {
    const m = createMetronome()
    const emitted = []
    const x = await capture(ctx, getMasterGain(), bpm === 60 ? 9 : 6, () => m.start(bpm, 4, (_b, t) => emitted.push(t)))
    m.stop()
    // onsets: first sample over threshold after a refractory period
    const on = []
    const thr = 0.04
    const refr = Math.floor(sr * (60 / bpm) * 0.5)
    let last = -refr
    for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > thr && i - last >= refr) { on.push(i / sr); last = i }
    const ioi = on.slice(1).map((t, i) => t - on[i])
    const period = 60 / bpm
    const errs = ioi.map((d) => Math.abs(d - period) * 1000)
    rec('metro', `${bpm} BPM click IOI error (audio graph, ${on.length} clicks)`, `mean ${mean(errs).toFixed(3)} ms, max ${Math.max(...errs).toFixed(3)} ms`, 'mean < 2 ms', on.length >= 4 && mean(errs) < 2, Math.max(...errs) > 0.5 ? 'ioi err ms: ' + errs.map((e) => e.toFixed(2)).join(' ') : undefined)
    const absErr = on.map((t) => { const at = t + x.frame0 / sr; return at - emitted.reduce((b, e) => (Math.abs(e - at) < Math.abs(b - at) ? e : b), Infinity) })
    // first click skipped: the audio thread is still warming up (a one-off few-ms delay is seen on the very first note);
    // accent (1500 Hz) and normal (1000 Hz) clicks cross the detection threshold ~0.2 ms apart, hence the 0.5 ms spread budget
    const lat = absErr.slice(1).map((e) => e * 1000)
    const latSpread = Math.max(...lat) - Math.min(...lat)
    rec('metro', `${bpm} BPM audible click vs scheduled time (constant latency)`, `offset ${mean(lat).toFixed(2)} ms, spread ${latSpread.toFixed(3)} ms`, 'spread < 0.5 ms, offset < 5 ms', Math.abs(mean(lat)) < 5 && latSpread < 0.5)
    const firstLate = absErr[0] * 1000 - mean(lat)
    rec('metro', `${bpm} BPM first click lands on its scheduled time`, `${firstLate.toFixed(2)} ms from steady-state`, '+-3 ms', Math.abs(firstLate) <= 3)
    const eIoi = emitted.slice(1).map((t, i) => Math.abs(t - emitted[i] - period) * 1000)
    rec('metro', `${bpm} BPM scheduler emitted times`, `max ${Math.max(...eIoi).toFixed(4)} ms`, '< 0.1 ms', eIoi.length >= 3 && Math.max(...eIoi) < 0.1)
  }
  // stop() must be silent immediately (clicks are queued up to 100 ms ahead)
  {
    const m = createMetronome()
    m.start(120, 4)
    await sleep(500) // next click (t = 0.56 s) is already queued
    const x = await capture(ctx, getMasterGain(), 0.5, () => m.stop())
    let pk = 0
    for (let i = Math.floor(sr * 0.01); i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    rec('metro', 'no click sounds after stop() (queued click cancelled)', `peak ${pk.toFixed(4)}`, '< 0.005', pk < 0.005)
  }
  // subdivision and bpm change keep the grid
  {
    const m = createMetronome()
    const t = []
    m.start(120, 4, (b, at) => t.push([b, at]), { subdivision: 2, reportSubdivisions: true })
    await sleep(3600)
    m.stop()
    const g = t.slice(1).map(([, a], i) => a - t[i][1])
    rec('metro', 'subdivision 2 at 120 BPM: eighth spacing', `${(mean(g) * 1000).toFixed(2)} ms`, '250 +-0.1', Math.abs(mean(g) - 0.25) < 0.0001)
    const beats = t.filter((_, i) => i % 2 === 0).map(([b]) => b)
    rec('metro', 'beat counter cycles 0..3', beats.slice(0, 6).join(','), '0,1,2,3,0,1', beats.slice(0, 6).join(',') === '0,1,2,3,0,1')
  }
  // tap tempo
  for (const bpm of [60, 100, 140]) {
    const rnd = seeded(bpm)
    const taps = []
    let t = 1000
    for (let i = 0; i < 8; i++) { taps.push(t + (rnd() - 0.5) * 20); t += 60000 / bpm }
    const tt = createTapTempo()
    let est = null
    taps.forEach((x) => { est = tt.tap(x) })
    const pure = tapTempo(taps)
    rec('metro', `tap tempo ${bpm} BPM (+-10ms jitter): createTapTempo / tapTempo`, `${est} / ${pure?.toFixed(2)}`, '+-1.5% each', Math.abs(est - bpm) / bpm < 0.015 && Math.abs(pure - bpm) / bpm < 0.015)
  }
  {
    const tt = createTapTempo()
    tt.tap(0); tt.tap(500)
    const afterGap = tt.tap(10000)
    rec('metro', 'tap tempo resets after >2 s gap', String(afterGap), 'null', afterGap === null)
  }
  return R
}

export async function run(sec) {
  R.length = 0
  const fn = { pitch, synth, metro }[sec] ?? (globalThis.__sections?.[sec])
  const extra = await loadExtra()
  const f = fn ?? extra[sec]
  if (!f) throw new Error('unknown section ' + sec)
  await f()
  return R
}

async function loadExtra() {
  const m = await import('/e2e/audit.browser2.mjs?' + Date.now())
  return m.make({ R, rec, approx, centsOf, midiHz, median, mean, harmonicTone, addInto, seeded, sleep, peakHz })
}
