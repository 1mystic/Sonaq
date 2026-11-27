/* Run: npx tsx src/connectors/__selftest.ts */
import { parseYouTubeLink } from './link'
import { singStats } from './stats'
declare const process: { exit(n: number): never }
function eq(a: unknown, b: unknown): void {
  if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FAIL', JSON.stringify(a), JSON.stringify(b)); process.exit(1) }
}
const id = 'dQw4w9WgXcQ'
const L = 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf'
eq(parseYouTubeLink(`https://www.youtube.com/watch?v=${id}`), { videoId: id })
eq(parseYouTubeLink(`https://music.youtube.com/watch?v=${id}&si=abc`), { videoId: id })
eq(parseYouTubeLink(`https://youtu.be/${id}?t=42`), { videoId: id })
eq(parseYouTubeLink(`youtube.com/shorts/${id}`), { videoId: id })
eq(parseYouTubeLink(`https://www.youtube.com/embed/${id}`), { videoId: id })
eq(parseYouTubeLink(`https://m.youtube.com/watch?v=${id}&list=${L}`), { listId: L, videoId: id })
eq(parseYouTubeLink(`https://music.youtube.com/playlist?list=${L}`), { listId: L })
eq(parseYouTubeLink(`https://www.youtube.com/playlist?list=LL`), null)
eq(parseYouTubeLink(id), { videoId: id })
eq(parseYouTubeLink(L), { listId: L })
eq(parseYouTubeLink('https://example.com/watch?v=' + id), null)
eq(parseYouTubeLink('hello world'), null)
eq(parseYouTubeLink(''), null)
const flat = Array.from({ length: 100 }, () => 60)
const s = singStats(flat)
eq(s.steadiness, 100); eq(s.lowMidi, 60); eq(s.semitones, 0)
const wob = singStats(Array.from({ length: 100 }, (_, i) => 60 + (i % 2) * 0.5))
eq(wob.steadiness !== null && wob.steadiness < 50, true)
eq(singStats([null, null]).steadiness, null)
eq(singStats([...flat, null]).voicedPct, 99)
console.log('connectors selftest ok')
