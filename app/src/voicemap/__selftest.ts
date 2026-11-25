/* Run: npx tsx src/voicemap/__selftest.ts */
function eq(a: unknown, b: unknown): void {
  if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FAIL', a, b); process.exit(1) }
}
declare const process: { exit(n: number): never }
const assert = { equal: eq, deepEqual: eq, ok: (c: unknown) => eq(!!c, true) }
import { P, L, MIDI_MIN, binOf, dbfsOf, gridFrom, contourOf, statsOf, addDelta, addWeekDelta, heatOf, levelOfDb } from './model'

assert.equal(binOf(60, 0), -1)
assert.equal(binOf(10, 0.1), -1)
assert.equal(binOf(NaN, 0.1), -1)
const i = binOf(60.2, 0.1) // -20 dBFS
assert.equal(Math.floor(i / L), 60 - MIDI_MIN)
assert.equal(i % L, Math.floor((-20 + 80) / 2))
assert.ok(Math.abs(dbfsOf(0.1) + 20) < 1e-9)
assert.equal(levelOfDb(-70), 0)
assert.equal(levelOfDb(-10), 100)

let cells = {}
const delta: Record<number, number> = {}
for (let m = 55; m <= 67; m++) for (const r of [0.01, 0.05, 0.2]) delta[binOf(m, r)] = 5
cells = addDelta(cells, delta, 1)
cells = addDelta(cells, delta, 2)
const g = gridFrom(cells)
assert.equal(g.length, P * L)
const s = statsOf(g)
assert.equal(s.lowMidi, 55)
assert.equal(s.highMidi, 67)
assert.equal(s.semitones, 12)
assert.equal(s.notes, 13)
assert.ok(s.dynamicDb >= 20)
assert.ok(s.sweetLow !== null && s.sweetHigh! - s.sweetLow! <= 4)
const c = contourOf(g)
assert.ok(c[60 - MIDI_MIN] && c[60 - MIDI_MIN]!.hi > c[60 - MIDI_MIN]!.lo)
assert.equal(c[0], null)
const w = addWeekDelta(addWeekDelta({}, { 3: 1 }), { 3: 2, 4: 1 })
assert.deepEqual(w, { 3: 3, 4: 1 })
assert.equal(heatOf(0, 10), 0)
assert.equal(heatOf(10, 10), 1)
assert.equal(statsOf(gridFrom({})).lowMidi, null)
console.log('voicemap selftest ok')
