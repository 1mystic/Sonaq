import { useMemo, useState } from 'react'
import { Minus, Play, Plus } from 'lucide-react'
import { Button, Card, Chip, SegmentedControl } from '@/ui'
import { chordNotes, getAudioContext, playChord, resumeAudio, type ChordQuality } from '@/audio'
import { pcName, pcOfRoot } from '../chordData'
import { Label, Split, ToolShell } from '../shared'

const RE = /^([A-G])([#b♯♭]?)([^/]*)(?:\/([A-G])([#b♯♭]?))?$/
const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const mod12 = (n: number) => ((n % 12) + 12) % 12
const acc = (a: string) => (a === '#' || a === '♯' ? 1 : a === 'b' || a === '♭' ? -1 : 0)

interface Tok { raw: string; pc?: number; qual?: string; bassPc?: number }
function parse(text: string): Tok[] {
  return text.split(/(\s+)/).filter((s) => s.length > 0).map((raw) => {
    if (/^\s+$/.test(raw)) return { raw }
    const m = RE.exec(raw)
    if (!m) return { raw }
    return { raw, pc: mod12({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C'] + acc(m[2])), qual: m[3], bassPc: m[4] ? mod12({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[4] as 'C'] + acc(m[5])) : undefined }
  })
}
const render = (t: Tok, semis: number, flats: boolean) =>
  t.pc == null ? t.raw : `${pcName(t.pc + semis, flats)}${t.qual}${t.bassPc != null ? `/${pcName(t.bassPc + semis, flats)}` : ''}`

const isMinor = (q: string) => /^(m(?!aj)|min|-)/.test(q)
const isOpenShape = (t: Tok, shift: number) => {
  if (t.pc == null) return true
  const pc = mod12(t.pc + shift)
  const q = t.qual ?? ''
  if (/dim|aug|b5|#5/.test(q)) return false
  if (isMinor(q)) return [9, 4, 2].includes(pc) // Am Em Dm
  return [0, 2, 4, 7, 9].includes(pc) || (pc === 11 && /^7/.test(q)) // C D E G A, B7
}
const QMAP: [RegExp, ChordQuality][] = [[/^maj7|^M7/, 'maj7'], [/^(m7|min7)/, 'min7'], [/^(m|min)(?!aj)/, 'min'], [/^dim/, 'dim'], [/^aug/, 'aug'], [/^sus2/, 'sus2'], [/^sus4|^sus/, 'sus4'], [/^7/, '7']]

export default function TransposeTool() {
  const [text, setText] = useState('C G Am F')
  const [mode, setMode] = useState<'semis' | 'key'>('semis')
  const [semis, setSemis] = useState(2)
  const [fromKey, setFromKey] = useState('C')
  const [toKey, setToKey] = useState('D')
  const [pref, setPref] = useState<'auto' | 'sharp' | 'flat'>('auto')

  const toks = useMemo(() => parse(text), [text])
  const shift = mode === 'semis' ? semis : mod12(pcOfRoot(toKey) - pcOfRoot(fromKey))
  const targetPc = mode === 'key' ? pcOfRoot(toKey) : mod12((toks.find((t) => t.pc != null)?.pc ?? 0) + shift)
  const flats = pref === 'flat' || (pref === 'auto' && (mode === 'key' ? toKey.includes('b') || toKey === 'F' : [5, 10, 3, 8, 1].includes(targetPc)))
  const out = useMemo(() => toks.map((t) => render(t, shift, flats)).join(''), [toks, shift, flats])
  const count = toks.filter((t) => t.pc != null).length

  const suggestions = useMemo(() => {
    const chords = toks.filter((t) => t.pc != null)
    if (!chords.length) return []
    const res: { capo: number; shapes: string; score: number }[] = []
    for (let c = 0; c <= 9; c++) {
      const score = chords.filter((t) => isOpenShape(t, shift - c)).length / chords.length
      res.push({ capo: c, score, shapes: toks.map((t) => render(t, shift - c, false)).join('') })
    }
    return res.sort((a, b) => b.score - a.score || a.capo - b.capo).slice(0, 4)
  }, [toks, shift])

  const play = async () => {
    await resumeAudio()
    const t0 = getAudioContext().currentTime + 0.05
    toks.filter((t) => t.pc != null).forEach((t, i) => {
      const q = QMAP.find(([re]) => re.test(t.qual ?? ''))?.[1] ?? 'maj'
      playChord(chordNotes(`${pcName((t.pc ?? 0) + shift, flats)}3`, q), 1.4, { when: t0 + i * 1.3, gain: 0.45 })
    })
  }

  return (
    <ToolShell title="Transpose and capo" lead="Type a progression, then shift it by semitones or to a new key. Capo suggestions favour easy open shapes.">
      <Split
        left={
          <div className="space-y-4">
            <Card variant="hero">
              <label htmlFor="prog" className="text-micro uppercase tracking-wide text-fg-2">Progression</label>
              <textarea id="prog" value={text} onChange={(e) => setText(e.target.value)} rows={3} spellCheck={false} placeholder="C G Am F"
                className="field mt-2 w-full resize-none rounded-md p-3 font-mono text-body text-fg outline-none focus-visible:outline-2 focus-visible:outline-flare" />
              <p className="mt-3 text-micro uppercase tracking-wide text-fg-2">Result {shift === 0 ? '(unchanged)' : `(${shift > 0 ? '+' : ''}${mode === 'semis' ? semis : shift} semitones)`}</p>
              <p className="mt-1 min-h-14 whitespace-pre-wrap break-words font-mono text-section font-semibold" aria-live="polite">{count ? out : 'Enter chords such as Am7 or F#m/C#'}</p>
              <Button className="mt-3" variant="accent" size="sm" icon={<Play className="fill-current" />} onClick={() => void play()} disabled={!count}>Play</Button>
            </Card>
            <Card>
              <Label>Capo suggestions</Label>
              <ul className="space-y-2">
                {suggestions.map((s) => (
                  <li key={s.capo} className="flex items-start justify-between gap-3 rounded-lg surface-2 p-3">
                    <div className="min-w-0">
                      <p className="text-body font-semibold">{s.capo === 0 ? 'No capo' : `Capo ${s.capo}`}</p>
                      <p className="mt-0.5 break-words font-mono text-meta text-fg-2">{s.shapes}</p>
                    </div>
                    <span className={s.score === 1 ? 'shrink-0 text-meta font-semibold text-ok' : 'shrink-0 text-meta text-fg-2'}>{s.score === 1 ? 'All open' : `${Math.round(s.score * 100)}% open`}</span>
                  </li>
                ))}
                {!suggestions.length && <li className="text-meta text-fg-2">Add a chord progression to see suggestions.</li>}
              </ul>
              <p className="mt-3 text-meta text-fg-2">Open shapes here: C, D, E, G, A, Am, Em, Dm, B7 and their 7ths. Shapes show what you fret; the result above is what you hear.</p>
            </Card>
          </div>
        }
        right={
          <div className="space-y-6">
            <SegmentedControl<'semis' | 'key'> aria-label="Transpose mode" value={mode} onChange={setMode} options={[{ value: 'semis', label: 'By semitones' }, { value: 'key', label: 'To a key' }]} />
            {mode === 'semis' ? (
              <div>
                <Label>Semitones</Label>
                <div className="flex items-center gap-4">
                  <Button variant="surface" aria-label="Down one semitone" icon={<Minus />} onClick={() => setSemis((s) => Math.max(-11, s - 1))} />
                  <span className="min-w-16 text-center font-mono text-title tabular-nums">{semis > 0 ? '+' : ''}{semis}</span>
                  <Button variant="surface" aria-label="Up one semitone" icon={<Plus />} onClick={() => setSemis((s) => Math.min(11, s + 1))} />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <Label>From key</Label>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="From key">{KEYS.map((k) => <Chip key={k} selected={k === fromKey} onClick={() => setFromKey(k)}>{k}</Chip>)}</div>
                </div>
                <div>
                  <Label>To key</Label>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="To key">{KEYS.map((k) => <Chip key={k} selected={k === toKey} onClick={() => setToKey(k)}>{k}</Chip>)}</div>
                </div>
              </>
            )}
            <div>
              <Label>Accidentals</Label>
              <SegmentedControl<'auto' | 'sharp' | 'flat'> aria-label="Accidentals" value={pref} onChange={setPref} options={[{ value: 'auto', label: 'Auto' }, { value: 'sharp', label: 'Sharps ♯' }, { value: 'flat', label: 'Flats ♭' }]} />
            </div>
          </div>
        }
      />
    </ToolShell>
  )
}
