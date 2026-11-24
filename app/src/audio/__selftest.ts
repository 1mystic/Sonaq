// Run: npx tsx src/audio/__selftest.ts
import type { PitchFrame } from '../types'
import {
  centsBetween, chordNotes, hzToMidi, intervalName, labelFor, midiToHz, midiToNote, noteRange, noteToMidi, transpose,
} from './notes'
import { scoreGlide, scorePattern, scoreRhythm, scoreSustain } from './scoring'
import { tapTempo } from './metronome'

let n = 0
function ok(cond: boolean, msg: string): void {
  n++
  if (!cond) throw new Error(`FAIL: ${msg}`)
}
const near = (a: number, b: number, eps: number, msg: string) => ok(Math.abs(a - b) <= eps, `${msg} (${a} vs ${b})`)

// notes
ok(noteToMidi('C4') === 60, 'C4')
ok(noteToMidi('A4') === 69, 'A4')
ok(noteToMidi('C#4') === 61 && noteToMidi('Db4') === 61, 'C#/Db')
ok(noteToMidi('B#3') === 60, 'B#3')
ok(noteToMidi('Cb4') === 59, 'Cb4')
ok(noteToMidi('C-1') === 0, 'C-1')
ok(midiToNote(61) === 'C#4' && midiToNote(61, { flats: true }) === 'Db4', 'midiToNote')
near(midiToHz(69), 440, 1e-9, 'A4 hz')
near(midiToHz(60), 261.6256, 1e-3, 'C4 hz')
near(hzToMidi(440), 69, 1e-9, 'hzToMidi')
ok(transpose('C4', 14) === 'D5' && transpose('C4', -1) === 'B3', 'transpose')
ok(noteRange('C4', 'E4').join() === 'C4,C#4,D4,D#4,E4', 'noteRange')
ok(centsBetween('C4', 'D4') === 200, 'cents')
ok(labelFor('E4', 'C4', 'sargam') === 'Ga' && labelFor('D#4', 'C4', 'sargam') === 'Ga♭', 'sargam')
ok(labelFor('G5', 'C4', 'sargam') === 'Pa' && labelFor('F#4', 'C4', 'sargam') === 'Ma♯', 'sargam Pa/tivra')
ok(labelFor('A3', 'C4', 'solfege') === 'La' && labelFor('G4', 'G4', 'solfege') === 'Do', 'solfege')
ok(labelFor('C#4', 'C4', 'note') === 'C#', 'note label')
ok(intervalName(7) === 'Perfect 5th' && intervalName(12) === 'Octave', 'interval')
ok(chordNotes('C4', 'maj').join() === 'C4,E4,G4' && chordNotes('A3', 'min7').join() === 'A3,C4,E4,G4', 'chords')
ok(tapTempo([0, 500, 1000, 1500]) === 120, 'tapTempo')

// scoring helpers
const mk = (t: number, midi: number | null): PitchFrame => ({
  t, hz: midi === null ? null : midiToHz(midi), clarity: 0.95, midi,
  note: midi === null ? null : midiToNote(midi), cents: 0, rms: 0.1,
})
const series = (from: number, to: number, f: (t: number) => number | null) => {
  const out: PitchFrame[] = []
  for (let t = from; t < to; t += 16) out.push(mk(t, f(t)))
  return out
}

const perfect = scoreSustain(series(0, 2000, () => 60), 60)
ok(perfect.score >= 98, `sustain perfect ${perfect.score}`)
ok(perfect.inTunePct === 100, 'in tune pct')
const flat = scoreSustain(series(0, 2000, () => 59.7), 60)
ok(flat.score < perfect.score && flat.score > 40, `sustain 30c flat ${flat.score}`)
const off = scoreSustain(series(0, 2000, () => 62), 60)
ok(off.score === 0, 'sustain 2 semitones off = 0')
const oct = scoreSustain(series(0, 2000, () => 72), 60)
near(oct.score, 50, 5, 'octave partial credit')
ok(scoreSustain(series(0, 1000, () => null), 60).score === 0, 'silence = 0')
ok(scoreSustain([], 60).score === 0, 'empty = 0')
const sparse = scoreSustain(series(0, 2000, (t) => (t < 600 ? 60 : null)), 60)
ok(sparse.score < perfect.score, 'dropouts penalised')
const wobble = scoreSustain(series(0, 2000, (t) => 60 + 0.4 * Math.sin(t / 40)), 60)
ok((wobble.stability ?? 1) < (perfect.stability ?? 0), 'wobble less stable')

// pattern: 3 notes of 500ms, first 120ms of each is garbage
const targets = [{ midi: 60, start: 0, end: 500 }, { midi: 64, start: 500, end: 1000 }, { midi: 67, start: 1000, end: 1500 }]
const tm = (t: number) => (t < 500 ? 60 : t < 1000 ? 64 : 67)
const pat = scorePattern(series(0, 1500, (t) => (t % 500 < 100 ? tm(t) - 3 : tm(t))), targets)
ok(pat.score >= 98 && pat.correct === 3 && pat.total === 3, `pattern ignoring onset ${pat.score}`)
const patMiss = scorePattern(series(0, 1500, (t) => (t < 1000 ? tm(t) : null)), targets)
ok(patMiss.correct === 2 && patMiss.score > 60 && patMiss.score < 70, `pattern missing last ${patMiss.score}`)
const patOct = scorePattern(series(0, 1500, (t) => tm(t) + 12), targets)
near(patOct.score, 50, 3, 'pattern octave 50%')

// glide
const curve = (ms: number) => 60 + 5 * (ms / 1000)
const gl = scoreGlide(series(0, 2000, (t) => curve(t)), curve)
ok(gl.score >= 98, `glide perfect ${gl.score}`)
const glBad = scoreGlide(series(0, 2000, () => 60), curve)
ok(glBad.score < 50, `glide flat line ${glBad.score}`)

// rhythm
const exp = [0, 500, 1000, 1500]
ok(scoreRhythm([10, 495, 1040, 1500], exp).score === 100, 'rhythm perfect')
const r2 = scoreRhythm([100, 600, 1100, 1600], exp)
ok(r2.score > 40 && r2.score < 75, `rhythm ok-ish ${r2.score}`)
ok(scoreRhythm([], exp).score === 0, 'rhythm none')
const extra = scoreRhythm([0, 250, 500, 1000, 1500], exp)
ok(extra.score < 100 && extra.score >= 85, `extra tap penalised ${extra.score}`)
ok(scoreRhythm([0, 500], exp).correct === 2, 'rhythm partial')

console.log(`audio selftest: ${n} assertions passed`)
