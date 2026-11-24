// Run: npx tsx src/archive/__selftest.ts
import { analyzeSamples } from './analyze-core'

const sr = 44100
const f0 = 220 // A3
const segs = [2, 0.5, 2, 0.6, 1.5] // tone, gap, tone, gap, tone
const total = segs.reduce((a, b) => a + b, 0)
const x = new Float32Array(Math.round(total * sr))
let t0 = 0
let phase = 0
segs.forEach((d, k) => {
  const n = Math.round(d * sr)
  for (let i = 0; i < n; i++) {
    const t = i / sr
    if (k % 2 === 0) {
      const cents = 40 * Math.sin(2 * Math.PI * 5.5 * t)
      const f = f0 * Math.pow(2, cents / 1200)
      phase += (2 * Math.PI * f) / sr
      x[t0 + i] = 0.3 * Math.sin(phase)
    }
  }
  t0 += n
})
let n = 0
const ok = (c: boolean, m: string) => { n++; if (!c) throw new Error('FAIL: ' + m) }
const a = analyzeSamples(x, sr, { kind: 'singing' })
console.log(JSON.stringify({ ...a, pitch: a.pitch && { ...a.pitch, track: a.pitch.track.length }, loudness: { ...a.loudness, envelope: a.loudness.envelope.length } }, null, 1))
ok(!!a.pitch && Math.abs(a.pitch.medianHz - 220) < 6, 'median near A3')
ok(a.pitch?.medianNote === 'A3', 'note A3')
ok(!!a.vibrato && Math.abs(a.vibrato.rateHz - 5.5) < 0.8, 'vibrato rate ~5.5')
ok(!!a.vibrato && a.vibrato.extentCents > 20 && a.vibrato.extentCents < 60, 'vibrato extent')
ok(a.sustainedNotes >= 3, 'three sustained notes')
const s = analyzeSamples(x, sr, { kind: 'speaking' })
ok(s.speech?.pauseCount === 2, `2 pauses (got ${s.speech?.pauseCount})`)
ok(Math.abs((s.speech?.meanPauseSec ?? 0) - 0.55) < 0.15, 'mean pause')
console.log(`ok (${n} assertions)`)
