/* Run: npx tsx src/songs/__selftest.ts */
import { contourToNotes, estimateKey, estimateTempo, extractContour, notesToPhrases, rangeFit, computePeaks } from './dsp'
import { StretchEngine } from './stretch'
import { scoreTake } from './feedback'
import { alignToOnsets, autoTimeFromPhrases, cleanPaste, detectOnsets, effEnd, lineAt, nudgeLines, parseLrc, parseLyricsJson, parseStamp, snapTime, toJson, toLrc } from './lyrics'

const SR = 44100
const BPM = 100
const DUR = 24
const beat = 60 / BPM
const seq = [60, 62, 64, 67, 60, 64, 62, 60]
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

let seed = 7
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1

const melody = new Float32Array(SR * DUR)
const clicks = new Float32Array(SR * DUR)
for (let b = 0; b * beat < DUR - beat; b++) {
  const t0 = 0.3 + b * beat
  const m = seq[b % seq.length]
  const s = Math.floor(t0 * SR)
  const len = Math.floor(beat * 0.9 * SR)
  for (let i = 0; i < len && s + i < melody.length; i++) {
    const env = Math.min(1, i / 300) * Math.min(1, (len - i) / 300)
    melody[s + i] = 0.4 * env * Math.sin((2 * Math.PI * hz(m) * i) / SR)
  }
  for (let i = 0; i < 0.012 * SR; i++) clicks[s + i] += 0.6 * rnd() * Math.exp(-i / (0.003 * SR))
}
const mix = melody.map((v, i) => v + clicks[i])

let fails = 0
const check = (name: string, ok: boolean, info = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`)
  if (!ok) fails++
}

const t0 = Date.now()
const tempo = estimateTempo(mix, SR)
check('bpm ~ 100 +-3', Math.abs(tempo.bpm - BPM) <= 3, `got ${tempo.bpm} (conf ${tempo.confidence.toFixed(2)})`)
check('beat offset ~ 0.3s', Math.abs(tempo.offsetSec - 0.3) < 0.06 || Math.abs(tempo.offsetSec - 0.3 - beat) < 0.06, `got ${tempo.offsetSec.toFixed(3)}`)
const key = estimateKey(mix, SR)
check('key C major or A minor', key.key === 'C major' || key.key === 'A minor', `got ${key.key}`)

const stem = extractContour(melody, SR, { mode: 'stem' })
const notes = contourToNotes(stem.track, stem.hz)
const got = notes.slice(0, 8).map((n) => n.midi)
check('stem contour note sequence', JSON.stringify(got) === JSON.stringify(seq), `got ${got.join(',')} (${notes.length} notes)`)
const first = notes[0]
check('first note timing', first && Math.abs(first.start - 0.3) < 0.12, first ? `start ${first.start.toFixed(2)}` : '')
const ph = notesToPhrases(notes)
check('phrases built', ph.length >= 1, `${ph.length}`)

const approx = extractContour(mix, SR, { mode: 'mix' })
const anotes = contourToNotes(approx.track, approx.hz)
check('mix contour finds most notes (approximate)', anotes.length >= 20, `${anotes.length} notes, first ${anotes.slice(0, 8).map((n) => n.midi).join(',')}`)

const fit = rangeFit(stem.track, 45, 64) // A2..E4
check('range fit suggests a transpose into range', !!fit && fit.fits, fit ? `${fit.suggestedTranspose} ${fit.message}` : 'null')
check('peaks', computePeaks(mix, 100).length === 100)

// time-stretch engine: rate 0.5 should about double the output length, pitch preserved
{
  const eng = new StretchEngine([melody.slice(0, SR * 8)], SR)
  eng.setRate(0.5)
  eng.setPitchSemis(0)
  const out = new Float32Array(SR * 6)
  const block = new Float32Array(1024)
  for (let o = 0; o < out.length; o += 1024) {
    eng.process([block], 1024)
    out.set(block.subarray(0, Math.min(1024, out.length - o)), o)
  }
  const pos = eng.position()
  check('stretch rate 0.5 position', Math.abs(pos - 3) < 0.15, `pos ${pos.toFixed(2)}s after 6s`)
  const c = extractContour(out, SR, { mode: 'stem' })
  const n2 = contourToNotes(c.track, c.hz).slice(0, 4).map((n) => n.midi)
  check('stretch keeps pitch', JSON.stringify(n2) === JSON.stringify([60, 62, 64, 67]), n2.join(','))
  const eng2 = new StretchEngine([melody.slice(0, SR * 8)], SR)
  eng2.setPitchSemis(2)
  const out2 = new Float32Array(SR * 4)
  for (let o = 0; o < out2.length; o += 1024) {
    eng2.process([block], 1024)
    out2.set(block.subarray(0, Math.min(1024, out2.length - o)), o)
  }
  const c2 = extractContour(out2, SR, { mode: 'stem' })
  const n3 = contourToNotes(c2.track, c2.hz).slice(0, 4).map((n) => n.midi)
  check('transpose +2', JSON.stringify(n3) === JSON.stringify([62, 64, 66, 69]), n3.join(','))
}

// scoring: a perfect and a flat take
{
  const mk = (off: number) => {
    const fr: { songSec: number; midi: number | null; cents: number }[] = []
    for (const n of notes.slice(0, 8)) for (let t = n.start; t < n.end; t += 0.02) fr.push({ songSec: t, midi: n.midi + off, cents: 0 })
    return fr
  }
  const good = scoreTake(mk(0), ph.slice(0, 1), { beats: [], transpose: 0 })
  const flat = scoreTake(mk(-0.6), ph.slice(0, 1), { beats: [], transpose: 0 })
  check('score perfect > flat', good.score > 90 && flat.score < 40, `${good.score} vs ${flat.score}`)
  check('flat take flagged', flat.items.some((i) => /flat/i.test(i.title + i.detail)), flat.items.map((i) => i.title).join(' | '))
}

// lyrics
{
  const l = parseLrc('[ti:x]\n[00:01.50] Hello world\n[00:05.00][01:00.5]Again\n[00:03]Mid')
  check('lrc parse', l.length === 4 && l[0].t === 1.5 && l[1].text === 'Mid' && l[3].t === 60.5, JSON.stringify(l))
  check('lrc roundtrip', parseLrc(toLrc(l)).length === 4)
  const at = lineAt(l, 2.2)
  check('lineAt', at.index === 0 && at.frac > 0 && at.frac < 1, JSON.stringify(at))
  check('lineAt before', lineAt(l, 0.5).index === -1)
  const mk = (a: number, b: number) => ({ start: a, end: b, notes: [] })
  const phr = [mk(1, 3), mk(5, 9), mk(12, 14)]
  const same = autoTimeFromPhrases(['a', 'b', 'c'], phr)
  check('auto one per phrase', same.map((x) => x.t).join() === '1,5,12')
  const more = autoTimeFromPhrases(['a', 'b', 'c', 'd', 'e'], phr)
  check('auto split', more.length === 5 && more.every((x, i) => i === 0 || x.t > more[i - 1].t))
  const fewer = autoTimeFromPhrases(['a', 'b'], phr)
  check('auto merge', fewer.length === 2 && fewer[0].t === 1)
}

// lyrics studio
{
  const c = cleanPaste('[Chorus]\nHello there | Bonjour\nVerse 2:\n12 Contributors\nSong Lyrics\nsecond line\n')
  check('clean paste', c.length === 2 && c[0].sub === 'Bonjour' && c[1].text === 'second line', JSON.stringify(c))
  const L = [{ t: 1, e: 2.5, text: 'a', sub: 'b' }, { t: 3, text: 'c' }]
  const back = parseLyricsJson(toJson(L))
  check('json roundtrip keeps e/sub', back.length === 2 && back[0].e === 2.5 && back[0].sub === 'b' && back[1].e === undefined)
  check('legacy json array', parseLyricsJson('[{"t":1,"text":"x"}]').length === 1)
  check('effEnd', effEnd(L, 0) === 2.5 && effEnd(L, 1) > 3)
  check('nudge moves e', nudgeLines(L, 500)[0].e === 3)
  check('lineAt uses e', Math.abs(lineAt(L, 1.75).frac - 0.5) < 0.01)
  check('parseStamp', parseStamp('1:02.5') === 62.5 && parseStamp('3.25') === 3.25 && parseStamp('x') === null)
  check('snapTime', snapTime(1.02, [0.5, 1, 2], 0.05) === 1 && snapTime(1.5, [0.5, 2], 0.1) === null)
  const on = detectOnsets(mix, SR)
  check('onsets near first click', on.some((o) => Math.abs(o.t - 0.3) < 0.06), `${on.length} onsets`)
  const al = alignToOnsets([{ t: 0.45, text: 'x' }], on, 0.4)
  check('align snaps', al.moved === 1 && Math.abs(al.lines[0].t - 0.3) < 0.06, String(al.lines[0].t))
}

console.log(`done in ${Date.now() - t0} ms, ${fails} failure(s)`)
declare const process: { exit(n: number): void }
process.exit(fails ? 1 : 0)
