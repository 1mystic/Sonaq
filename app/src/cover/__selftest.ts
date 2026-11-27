/* Run: npx tsx src/cover/__selftest.ts */
import { trackPitch, psolaShift } from './psola'
import { buildTargets, harmonyTargets, parseKey, ratiosFromTargets } from './tune'
import { autoAlign, autoAlignInfo } from './align'
import { cancelBacking, measureBleed } from './aec'
import { assessTake } from './quality'
import { tuneCurve } from './tune'
import { encodeWav } from './encode'
import { DEFAULT_COVER_SETTINGS } from './types'
import type { ReferenceContour } from '@/songs/types'

let fails = 0
const check = (name: string, ok: boolean, info = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`)
  if (!ok) fails++
}

const SR = 44100
const m2f = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

/** Harmonic tone with a time-varying midi curve. */
function synth(len: number, curve: (t: number) => number): Float32Array {
  const x = new Float32Array(len)
  let ph = 0
  for (let i = 0; i < len; i++) {
    ph += (2 * Math.PI * m2f(curve(i / SR))) / SR
    let v = 0
    for (let h = 1; h <= 8; h++) v += Math.sin(h * ph) / h
    x[i] = 0.3 * v
  }
  return x
}
const centsErr = (a: number, b: number) => Math.abs(a - b) * 100
const median = (v: number[]) => v.slice().sort((a, b) => a - b)[v.length >> 1]

// 220 Hz = A3 = 57; sung 40 cents sharp with vibrato
const base = 57.4
const x = synth(SR * 1, (t) => base + 0.15 * Math.sin(2 * Math.PI * 5.5 * t))
const t0 = Date.now()
const tr = trackPitch(x, SR, 100)
const errs: number[] = []
for (let i = 15; i < 85; i++) {
  const m = tr.midi[i]
  if (m === null) continue
  errs.push(centsErr(m, base + 0.15 * Math.sin(2 * Math.PI * 5.5 * (i / 100))))
}
check('trackPitch within 10 cents', errs.length > 60 && median(errs) < 10 && Math.max(...errs) < 20, `n=${errs.length} med=${median(errs).toFixed(1)}c max=${Math.max(...errs).toFixed(1)}c`)

const s = { ...DEFAULT_COVER_SETTINGS, target: 'chromatic' as const, strength: 1, speedMs: 0, keepVibratoCents: 0 }
const targets = buildTargets(tr.midi, 100, 0, s, undefined, 0, 'C major')
const mid = targets.slice(20, 80).filter((v): v is number => v !== null)
check('chromatic targets = 57', mid.length > 40 && mid.every((v) => Math.abs(v - 57) < 0.02), `sample ${mid[0]?.toFixed(3)}`)
const y = psolaShift(x, SR, tr.midi, 100, ratiosFromTargets(tr.midi, targets))
check('length preserved', y.length === x.length)
const tr2 = trackPitch(y, SR, 100)
const e2: number[] = []
for (let i = 20; i < 80; i++) { const m = tr2.midi[i]; if (m !== null) e2.push(centsErr(m, 57)) }
check('shifted output within 10 cents of target', e2.length > 45 && median(e2) < 10, `n=${e2.length} med=${median(e2).toFixed(1)}c`)

// harmony + key parsing
const h = harmonyTargets([64, null, 60], 2, 'C major')
check('E4 +2 steps = G4', h[0] === 67 && h[1] === null && h[2] === 64)
check('C4 -3 steps = G3 (C major)', harmonyTargets([60], -3, 'C major')[0] === 55)
const k = (a: string) => JSON.stringify(parseKey(a))
check('parseKey C major', k('C major') === '{"tonic":0,"mode":"major"}')
check('parseKey A# minor', k('A# minor') === '{"tonic":10,"mode":"minor"}')
check('parseKey Bb major / F#m / junk', k('Bb major') === '{"tonic":10,"mode":"major"}' && k('F#m') === '{"tonic":6,"mode":"minor"}' && k('') === '{"tonic":0,"mode":"major"}' && k('wat') === '{"tonic":0,"mode":"major"}')

const sc = buildTargets([61.3, 61.3, 61.3], 100, 0, { ...s, target: 'scale' }, undefined, 0, 'D major')
check('scale snap D major', sc.every((v) => v !== null && Math.abs(v - 61) < 0.01))

// melody mode with octave-off singer, and align
const seq = [60, 62, 64, 67, 65, 64, 62, 60, 69, 67]
const refHz = 20
const ref: ReferenceContour = { source: 'stem', hz: refHz, approximate: false, track: [] }
for (let i = 0; i < 12 * refHz; i++) ref.track.push(seq[Math.floor(i / refHz / 0.8) % seq.length])
const mel = buildTargets([48.3, 48.4], 100, 0.0, { ...s, target: 'melody' }, ref, 0, 'C major')
check('melody picks octave near sung', mel[0] !== null && Math.abs(mel[0] - 48) < 0.01, `${mel[0]}`)
const shiftTrue = 0.2
const sung: (number | null)[] = []
for (let i = 0; i < 600; i++) sung.push(seq[Math.floor((i / 100 + shiftTrue) / 0.8) % seq.length] + 12 + 0.1)
const am = autoAlign(sung, 100, 0, ref, 0)
check('autoAlign recovers 200 ms', Math.abs(am - 200) <= 30, `got ${am}`)
check('autoAlign without ref = 0', autoAlign(sung, 100, 0, undefined, 0) === 0)


/* ---------------- backing bleed cancellation ---------------- */
{
  const dur = 12
  const N = SR * dur
  let seed = 7
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1
  const voiceCurve = (t: number) => 50 + 6 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.3 * t))
  const voice = synth(N, voiceCurve)
  const backMelody = [62, 66, 69, 72, 67, 64, 71, 65]
  const back = synth(N, (t) => backMelody[Math.floor(t / 0.45) % backMelody.length])
  let lp = 0
  for (let i = 0; i < N; i++) { lp += 0.3 * (rnd() - lp); back[i] = back[i] * 0.8 + 0.35 * lp }
  // room: 60 ms direct path plus a short reverb tail
  const taps: [number, number][] = [[0.06, 1], [0.075, 0.5], [0.1, 0.35], [0.14, 0.25], [0.2, 0.15]]
  const echo = new Float32Array(N)
  for (const [d, g] of taps) {
    const o = Math.round(d * SR)
    for (let i = o; i < N; i++) echo[i] += g * 4 * back[i - o]
  }
  const mic = new Float32Array(N)
  for (let i = 0; i < N; i++) mic[i] = voice[i] + echo[i]
  const energy = (v: Float32Array) => { let e = 0; for (let i = SR; i < v.length; i++) e += v[i] * v[i]; return e }
  const db = (a: number, b: number) => 10 * Math.log10(a / b)
  const t1 = Date.now()
  const r = cancelBacking(mic, back, SR, {})
  const ms = Date.now() - t1
  const resid = new Float32Array(N)
  for (let i = 0; i < N; i++) resid[i] = r.voice[i] - voice[i]
  const dropBack = db(energy(echo), energy(resid))
  const dropVoice = db(energy(voice), energy(r.voice))
  check('AEC delay estimate = 60 ms', Math.abs(r.delayMs - 60) < 3, `got ${r.delayMs.toFixed(1)} ms`)
  check('AEC removes backing by > 15 dB', dropBack > 15, `${dropBack.toFixed(1)} dB (bleed ${r.bleedDb.toFixed(1)} dB, ${ms} ms for ${dur}s)`)
  check('AEC keeps voice within 3 dB', Math.abs(dropVoice) < 3, `${dropVoice.toFixed(2)} dB`)
  const follow = (x: Float32Array, curve: (t: number) => number) => {
    const t = trackPitch(x, SR, 100)
    const e: number[] = []
    for (let i = 100; i < 1100; i++) { const m = t.midi[i]; if (m !== null) e.push(centsErr(m, curve(i / 100))) }
    return { n: e.length, med: e.length ? median(e) : 9999 }
  }
  const bc = (t: number) => backMelody[Math.floor(t / 0.45) % backMelody.length]
  const beforeV = follow(mic, voiceCurve)
  const beforeB = follow(mic, bc)
  const afterV = follow(r.voice, voiceCurve)
  const afterB = follow(r.voice, bc)
  check('mic pitch follows the backing before cancellation', beforeB.med < beforeV.med, `back ${beforeB.med.toFixed(0)}c voice ${beforeV.med.toFixed(0)}c`)
  check('cleaned pitch follows the voice', afterV.n > 400 && afterV.med < 30 && afterV.med < afterB.med, `voice ${afterV.med.toFixed(0)}c (n=${afterV.n}) back ${afterB.med.toFixed(0)}c`)
}


/* ---------------- pure-tone backing at -5 dB relative to the voice (user repro, no reverb) ---------------- */
{
  const N = SR * 10
  const song = new Float32Array(N + SR)
  const nt = [60, 62, 64, 65, 67, 65, 64, 62, 60, 62]
  for (let i = 0; i < song.length; i++) { const t = i / SR; song[i] = 0.2 * Math.sin(2 * Math.PI * m2f(nt[Math.floor(t / 2) % 10]) * t) + 0.05 * Math.sin(2 * Math.PI * 65.4 * t) }
  const vn = [64, 65, 67, 69, 71]
  const voice = new Float32Array(N)
  let ph = 0
  for (let i = 0; i < N; i++) { ph += (2 * Math.PI * m2f(vn[Math.floor(i / SR / 2)] + 0.4)) / SR; let v = 0; for (let h = 1; h <= 5; h++) v += Math.sin(h * ph) / h; voice[i] = 0.15 * v }
  const d = Math.round(0.06 * SR)
  const mic = new Float32Array(N)
  for (let i = 0; i < N; i++) mic[i] = voice[i] + (i >= d ? 0.5 * song[i - d] : 0)
  const ref = song.subarray(0, N)
  const pct = (x: Float32Array) => {
    const t = trackPitch(x, SR, 100)
    let ok = 0
    let n = 0
    for (let i = 0; i < t.midi.length; i++) { const m = t.midi[i]; if (m === null) continue; n++; if (Math.abs(m - (vn[Math.min(4, Math.floor(i / 200))] + 0.4)) < 1) ok++ }
    return Math.round((100 * ok) / Math.max(1, n))
  }
  const mb = measureBleed(mic, ref, SR)
  const r = cancelBacking(mic, ref, SR, {})
  const before = pct(mic)
  const after = pct(r.voice)
  check('tone bleed is detected (above the auto threshold)', mb.bleedDb > -21 && Math.abs(mb.delayMs - 60) < 3, `${mb.bleedDb.toFixed(1)} dB ${mb.delayMs.toFixed(0)} ms`)
  check('tone bleed: tracker follows voice after cancellation', before < 30 && after >= 90, `before ${before}% after ${after}%`)
}

/* ---------------- glide, quality gate ---------------- */
{
  const gs = { ...DEFAULT_COVER_SETTINGS, target: 'chromatic' as const, strength: 1, speedMs: 60, keepVibratoCents: 0 }
  // note A (57.25, sharp), 150 ms portamento, note B (62.8, flat)
  const midi: (number | null)[] = []
  for (let i = 0; i < 60; i++) midi.push(57.25)
  for (let i = 0; i < 15; i++) midi.push(57.25 + (5.55 * (i + 1)) / 15)
  for (let i = 0; i < 60; i++) midi.push(62.8)
  const out = tuneCurve(midi, 100, 0, gs, undefined, 0, 'C major').final as number[]
  let worst = 0
  for (let i = 40; i < 100; i++) worst = Math.min(worst, out[i + 1] - out[i])
  check('glide stays monotonic after correction', worst > -0.02, `worst step ${worst.toFixed(3)} st`)
  check('note bodies are corrected', Math.abs(out[45] - 57) < 0.05 && Math.abs(out[125] - 63) < 0.05, `${out[45].toFixed(2)} ${out[125].toFixed(2)}`)
  const rs = ratiosFromTargets([60, 60], [68, 63])
  check('formant-safe: shifts over 7 semitones are left alone', rs[0] === 1 && rs[1] > 1.1)

  const seqN = [60, 62, 64, 67, 65, 64, 62, 60, 69, 67]
  const rf: ReferenceContour = { source: 'stem', hz: 20, approximate: false, track: [] }
  for (let i = 0; i < 16 * 20; i++) rf.track.push(seqN[Math.floor(i / 20 / 0.8) % seqN.length])
  const mk = (shift: number, amp: number) => {
    const m: (number | null)[] = []
    const r: number[] = []
    for (let i = 0; i < 800; i++) { m.push(seqN[Math.floor((i / 100 + shift) / 0.8) % seqN.length] + 0.1); r.push(amp) }
    return { m, r }
  }
  const run = (shift: number, amp: number) => {
    const { m, r } = mk(shift, amp)
    const al = autoAlignInfo(m, 100, 0, rf, 0)
    const st = al.ms / 1000
    const tc = tuneCurve(m, 100, st, { ...gs, target: 'melody' }, rf, 0, 'C major')
    return assessTake(m, r, tc.notes, 100, st, rf, 0, al)
  }
  const good = run(0, 0.1)
  check('in-sync take is ok', good.level === 'ok' && good.sync === 'ok', `${good.level} ${good.sync} ${good.levelDb} dB`)
  const quiet = run(0, 0.003)
  check('quiet take flagged very-low', quiet.level === 'very-low', `${quiet.level} ${quiet.levelDb} dB`)
  const off = run(1.5, 0.1)
  check('take 1.5 s off the song flagged sync off', off.sync === 'off', `${off.sync} near ${off.nearRefPct}%`)
}

// wav header
const L = new Float32Array([0, 0.5, -0.5, 1])
const stub = { numberOfChannels: 1, length: 4, sampleRate: 44100, getChannelData: () => L }
const wav = encodeWav(stub)
const hdr = new TextDecoder().decode(new Uint8Array(await wav.arrayBuffer()).subarray(0, 4))
check('encodeWav header', hdr === 'RIFF' && wav.size === 44 + 8, `size ${wav.size}`)

console.log(`done in ${Date.now() - t0} ms`)
if (fails) {
  throw new Error(`${fails} FAILED`)
}
