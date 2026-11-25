/* Run: npx tsx src/cover/__selftest.ts */
import { trackPitch, psolaShift } from './psola'
import { buildTargets, harmonyTargets, parseKey, ratiosFromTargets } from './tune'
import { autoAlign } from './align'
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
const mel = buildTargets([48.3, 50.1], 100, 0.0, { ...s, target: 'melody' }, ref, 0, 'C major')
check('melody picks octave near sung', mel[0] !== null && Math.abs(mel[0] - 48) < 0.01, `${mel[0]}`)
const shiftTrue = 0.2
const sung: (number | null)[] = []
for (let i = 0; i < 600; i++) sung.push(seq[Math.floor((i / 100 + shiftTrue) / 0.8) % seq.length] + 12 + 0.1)
const am = autoAlign(sung, 100, 0, ref, 0)
check('autoAlign recovers 200 ms', Math.abs(am - 200) <= 30, `got ${am}`)
check('autoAlign without ref = 0', autoAlign(sung, 100, 0, undefined, 0) === 0)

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
