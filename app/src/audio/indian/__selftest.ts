// Run: npx tsx src/audio/indian/__selftest.ts
import { RAGAS, TIMES } from './ragas'
import { TALAS, layaName, matraMark, vibhagOf, vibhagStarts } from './talas'
import { SHRUTI_RATIOS, SWARASTHANAS, cents, nameFromFreq, parseSwaras, saHzFromMidi, swaraHz, swaraName, swaraRatio } from './theory'
import { ksSamples, shrutiVoices } from './synth'
import { accentOf, createTalaScheduler, stepSeconds } from './scheduler'

let n = 0
function ok(cond: boolean, msg: string): void {
  n++
  if (!cond) throw new Error(`FAIL: ${msg}`)
}
const near = (a: number, b: number, eps: number, msg: string) => ok(Math.abs(a - b) <= eps, `${msg} (${a} vs ${b})`)

// theory
ok(SWARASTHANAS.length === 12 && SHRUTI_RATIOS.length === 22, 'swaras and shrutis')
near(cents(swaraRatio(7, 'just')), 701.955, 0.001, 'just Pa')
near(cents(swaraRatio(7, 'equal')), 700, 1e-9, 'equal Pa')
near(cents(swaraRatio(4, 'just')), 386.314, 0.001, 'just Ga')
near(swaraRatio(-5, 'just'), 0.75, 1e-12, 'lower Pa is 3/4')
near(swaraRatio(19, 'just'), 3, 1e-12, 'upper Pa is 3')
ok(swaraName(1) === 'Re(k)' && swaraName(6) === 'Ma(t)' && swaraName(13, true) === "Re(k)'", 'names')
const sa = saHzFromMidi(48)
near(sa, 130.8128, 1e-3, 'Sa C3')
const m = nameFromFreq(swaraHz(sa, 9, 'just') * Math.pow(2, 12 / 1200), sa, 'just')
ok(m.semi === 9 && m.name === 'Dha' && Math.abs(m.cents - 12) < 1e-6, 'nameFromFreq Dha +12c')
ok(nameFromFreq(sa * 2, sa).abs === 12 && nameFromFreq(sa / 2, sa).abs === -12, 'octaves')
ok(parseSwaras("N, R G M P D N S'").join() === '-1,2,4,6,7,9,11,12', 'parse')

// ragas
ok(RAGAS.length >= 16, 'raga count')
for (const r of RAGAS) {
  const set = new Set(r.swaras)
  const all = [...r.aroha, ...r.avaroha, ...r.pakad.flat()]
  ok(all.every((s) => set.has(((s % 12) + 12) % 12)), `${r.name} uses only its swaras`)
  ok(r.swaras.includes(0), `${r.name} has Sa`)
  ok(TIMES.some((t) => t.id === r.time), `${r.name} time`)
}

// talas
for (const t of TALAS) {
  ok(t.theka.length === t.matras, `${t.name} theka length`)
  ok(t.vibhags.reduce((a, b) => a + b, 0) === t.matras, `${t.name} vibhag sum`)
  ok(vibhagStarts(t)[0] === 1 && vibhagOf(t, t.matras) === t.vibhags.length - 1, `${t.name} vibhags`)
}
ok(TALAS.find((t) => t.id === 'teentaal')!.matras === 16 && matraMark(TALAS[0], 1) === 'X' && matraMark(TALAS[0], 9) === '0' && matraMark(TALAS[0], 5) === '2', 'teentaal marks')
ok(layaName(40) === 'Vilambit' && layaName(120) === 'Madhya' && layaName(300) === 'Drut', 'laya names')
ok(accentOf(TALAS.find((t) => t.id === 'rupak')!, 1) === 'khali', 'rupak sam is khali')

// scheduler with an injected clock: first matra lands 60 ms after start, step is exact
{
  const got: { bol: string; w: number }[] = []
  const s = createTalaScheduler({ tala: TALAS[0], tempo: 120, mult: 2, saHz: 130, volume: 1 }, undefined, { now: () => 10, play: (bol, w) => got.push({ bol, w }) })
  s.start()
  s.stop()
  ok(got.length === 1 && Math.abs(got[0].w - 10.06) < 1e-9 && got[0].bol === 'Dha', 'scheduler first matra')
  near(s.step(), stepSeconds(120, 2), 1e-12, 'scheduler step')
  near(s.step(), 0.25, 1e-12, 'dugun halves the matra')
}

// shruti box: Pa exactly 3/2 above Sa
{
  const v = shrutiVoices('sapa', 'just')
  ok(v.some((x) => x.ratio === 1.5) && v.some((x) => x.ratio === 0.5), 'shruti sa pa ratios')
}

// Karplus-Strong pitch via autocorrelation with parabolic refinement
function acPitch(x: Float32Array, sr: number, f0: number): number {
  const lo = Math.floor(sr / (f0 * 1.06)), hi = Math.ceil(sr / (f0 / 1.06))
  const start = Math.floor(sr * 0.1), len = Math.floor(sr * 0.5)
  let best = lo, bv = -Infinity
  const r = (lag: number) => { let s = 0; for (let i = 0; i < len; i++) s += x[start + i] * x[start + i + lag]; return s }
  for (let lag = lo; lag <= hi; lag++) { const v = r(lag); if (v > bv) { bv = v; best = lag } }
  const a = r(best - 1), b = r(best), c = r(best + 1)
  const off = (a - c) / (2 * (a - 2 * b + c))
  return sr / (best + off)
}
for (const f of [110, 220, 440, 880]) {
  const x = ksSamples(48000, f, 1.5)
  const got = acPitch(x, 48000, f)
  near(cents(got / f), 0, 4, `KS ${f} Hz`)
}
console.log(`indian selftest: ${n} checks passed`)
