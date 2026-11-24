import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card, IconButton, SegmentedControl, ToggleSwitch, cn } from '@/ui'
import { labelFor, midiToNote, playNote, resumeAudio } from '@/audio'
import { useSettings } from '@/store'
import { Label, ToolShell } from '../shared'

const BLACK = new Set([1, 3, 6, 8, 10])
// A W S E D F T G Y H U J K -> semitone offset from the octave's C
const KEYMAP: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 }
const KEYCAP = Object.fromEntries(Object.entries(KEYMAP).map(([k, v]) => [v, k.toUpperCase()]))

export default function PianoTool() {
  const labels = useSettings((s) => s.pitchLabels)
  const setSettings = useSettings((s) => s.set)
  const [octave, setOctave] = useState(3) // lowest C of the 2-octave range
  const [sustain, setSustain] = useState(false)
  const [down, setDown] = useState<Set<number>>(new Set())
  const pointer = useRef(false)
  const live = useRef({ octave, sustain })
  live.current = { octave, sustain }

  const start = useCallback((midi: number) => {
    void resumeAudio()
    playNote(midi, live.current.sustain ? 4 : 0.9, { timbre: 'piano', gain: 0.6 })
    setDown((s) => new Set(s).add(midi))
  }, [])
  const end = useCallback((midi: number) => {
    setDown((s) => { const n = new Set(s); n.delete(midi); return n })
  }, [])

  useEffect(() => {
    const held = new Set<string>()
    const kd = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const t = e.target as HTMLElement
      if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return
      const k = e.key.toLowerCase()
      if (k === 'z') { setOctave((o) => Math.max(1, o - 1)); return }
      if (k === 'x') { setOctave((o) => Math.min(5, o + 1)); return }
      if (k in KEYMAP && !held.has(k)) {
        held.add(k)
        start(12 * (live.current.octave + 1) + KEYMAP[k])
      }
    }
    const ku = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k in KEYMAP) { held.delete(k); end(12 * (live.current.octave + 1) + KEYMAP[k]) }
    }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    const up = () => { pointer.current = false; setDown(new Set()) }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [start, end])

  const base = 12 * (octave + 1)
  const mids = Array.from({ length: 25 }, (_, i) => base + i) // C..C (two octaves + top C)
  const whites = mids.filter((m) => !BLACK.has(m % 12))
  const wPct = 100 / whites.length
  const label = (m: number) => labelFor(midiToNote(m), 'C4', labels)

  const keyProps = (m: number) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId); pointer.current = true; start(m) },
    onPointerEnter: () => { if (pointer.current) start(m) },
    onPointerLeave: () => end(m),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(m) } },
    onKeyUp: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') end(m) },
    'aria-label': `${midiToNote(m)}`,
    'aria-pressed': down.has(m),
  })

  return (
    <ToolShell title="Piano" lead="Play with touch or mouse, or type on the home row: A W S E D F T G Y H U J K. Z and X shift the octave.">
      <Card variant="hero" className="p-3 md:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <IconButton icon={<ChevronLeft />} aria-label="Octave down" onClick={() => setOctave((o) => Math.max(1, o - 1))} disabled={octave <= 1} />
            <span className="min-w-24 text-center font-mono text-body tabular-nums">C{octave} – C{octave + 2}</span>
            <IconButton icon={<ChevronRight />} aria-label="Octave up" onClick={() => setOctave((o) => Math.min(5, o + 1))} disabled={octave >= 5} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-meta text-fg-2">Sustain</span>
            <ToggleSwitch checked={sustain} onChange={setSustain} label="Sustain" className="[&>span:first-child]:bg-ink-700" />
          </div>
        </div>
        <div className="relative h-52 select-none touch-none sm:h-64 lg:h-80" role="group" aria-label="Piano keyboard">
          {whites.map((m, i) => (
            <button
              key={m}
              type="button"
              {...keyProps(m)}
              className={cn(
                'absolute inset-y-0 flex flex-col items-center justify-end rounded-b-md border border-black/25 pb-2 text-on-light transition-colors',
                down.has(m) ? 'bg-accent' : 'bg-paper',
              )}
              style={{ left: `${i * wPct}%`, width: `${wPct}%` }}
            >
              <span className="text-micro font-semibold text-on-light">{label(m)}</span>
              {m % 12 === 0 && <span className="font-mono text-micro text-on-light/60">C{Math.floor(m / 12) - 1}</span>}
              {KEYCAP[m - base] && !BLACK.has(m % 12) && <span className="mt-1 hidden rounded border border-black/20 px-1 font-mono text-micro text-on-light/60 md:inline">{KEYCAP[m - base]}</span>}
            </button>
          ))}
          {mids.filter((m) => BLACK.has(m % 12)).map((m) => {
            const wi = whites.filter((w) => w < m).length
            return (
              <button
                key={m}
                type="button"
                {...keyProps(m)}
                className={cn('absolute top-0 z-10 flex h-[60%] flex-col items-center justify-end rounded-b-md border border-black/60 pb-2 shadow-e2', down.has(m) ? 'bg-accent text-on-accent' : 'bg-black/90 text-white')}
                style={{ left: `${wi * wPct - wPct * 0.3}%`, width: `${wPct * 0.6}%` }}
              >
                <span className="text-micro opacity-80">{label(m)}</span>
                {KEYCAP[m - base] && <span className="mt-1 hidden font-mono text-micro opacity-60 md:inline">{KEYCAP[m - base]}</span>}
              </button>
            )
          })}
        </div>
      </Card>
      <div className="mt-6 max-w-sm">
        <Label>Key labels</Label>
        <SegmentedControl<'note' | 'solfege' | 'sargam'>
          aria-label="Key labels"
          value={labels}
          onChange={(v) => setSettings({ pitchLabels: v })}
          options={[{ value: 'note', label: 'Note' }, { value: 'solfege', label: 'Solfège' }, { value: 'sargam', label: 'Sargam' }]}
        />
        <p className="mt-2 text-meta text-fg-2">Solfège and sargam are movable: C is Do / Sa. This follows your pitch label setting.</p>
      </div>
    </ToolShell>
  )
}
