import { useEffect, useRef, useState } from 'react'
import { Mic, Play, RotateCcw, Square } from 'lucide-react'
import { Button, Chip, ConsolePanel, Led, LedReadout, SegmentedControl, ToggleSwitch } from '@/ui'
import { createMetronome, resumeAudio, startOnsets, tapTempo, type Metronome } from '@/audio'
import { buzz } from '../tunings'
import { useSettings } from '@/store'
import { Label, Split, ToolShell } from '../shared'

const TERMS: [number, string][] = [[40, 'Grave'], [60, 'Largo'], [66, 'Larghetto'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto'], [999, 'Prestissimo']]
export const italian = (bpm: number) => TERMS.find(([max]) => bpm < max)![1]
const clamp = (n: number) => Math.max(30, Math.min(260, Math.round(n)))

function stabilityOf(taps: number[]): number | null {
  if (taps.length < 4) return null
  const iv = taps.slice(1).map((t, i) => t - taps[i])
  const mean = iv.reduce((a, b) => a + b, 0) / iv.length
  const sd = Math.sqrt(iv.reduce((a, b) => a + (b - mean) ** 2, 0) / iv.length)
  return Math.max(0, Math.min(100, Math.round(100 - (sd / mean) * 400)))
}

export default function TempoTool() {
  const haptics = useSettings((s) => s.haptics)
  const [bpm, setBpm] = useState(0)
  const [taps, setTaps] = useState<number[]>([])
  const [run, setRun] = useState(false)
  const [runBpm, setRunBpm] = useState(0)
  const [beats, setBeats] = useState(4)
  const [accent, setAccent] = useState(true)
  const [beat, setBeat] = useState(-1)
  const [trainer, setTrainer] = useState(false)
  const [step, setStep] = useState(4)
  const [bars, setBars] = useState(4)
  const [maxBpm, setMaxBpm] = useState(160)
  const [listening, setListening] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const met = useRef<Metronome | null>(null)
  const stopOnsets = useRef<(() => void) | null>(null)
  const onsets = useRef<number[]>([])
  const cfg = useRef({ trainer, step, bars, maxBpm, beats })
  cfg.current = { trainer, step, bars, maxBpm, beats }

  useEffect(() => () => { met.current?.stop(); stopOnsets.current?.() }, [])

  const onTap = async () => {
    await resumeAudio()
    const now = performance.now()
    const next = (taps.length && now - taps[taps.length - 1] > 2000 ? [] : taps).concat(now).slice(-8)
    setTaps(next)
    const b = tapTempo(next)
    if (b) setBpm(clamp(b))
    buzz(10, haptics)
  }
  const reset = () => { setTaps([]); setBpm(0) }

  const begin = async (start: number) => {
    await resumeAudio()
    met.current ??= createMetronome()
    const m = met.current
    let count = 0
    let cur = clamp(start)
    setRunBpm(cur)
    m.start(cur, accent ? beats : 1, (b) => {
      const c = cfg.current
      const idx = accent ? b : count % c.beats
      setBeat(idx)
      if (idx === 0 && count > 0 && c.trainer && count % (c.bars * c.beats) === 0 && cur < c.maxBpm) {
        cur = Math.min(c.maxBpm, cur + c.step)
        m.setBpm(cur)
        setRunBpm(cur)
      }
      count++
    })
    setRun(true)
  }
  const stop = () => { met.current?.stop(); setRun(false); setBeat(-1) }
  const send = () => void begin(bpm || 100)

  // restart on structural changes while running
  useEffect(() => { if (run) void begin(runBpm || bpm || 100) /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [beats, accent])

  const listen = async () => {
    if (listening) { stopOnsets.current?.(); stopOnsets.current = null; setListening(false); return }
    setErr(null)
    try {
      onsets.current = []
      stopOnsets.current = await startOnsets((t) => {
        const a = onsets.current
        if (a.length && t - a[a.length - 1] > 2000) a.length = 0
        a.push(t)
        if (a.length > 8) a.shift()
        const iv = a.slice(1).map((x, i) => x - a[i]).sort((x, y) => x - y)
        if (iv.length >= 3) {
          let b = 60000 / iv[Math.floor(iv.length / 2)]
          while (b < 50) b *= 2
          while (b > 220) b /= 2
          setBpm(clamp(b))
        }
      })
      setListening(true)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not open the microphone.')
    }
  }

  const stability = stabilityOf(taps)
  const shown = run ? runBpm : bpm
  const R = 80

  return (
    <ToolShell title="Tap tempo" lead="Tap the pad in time with the music, then send the tempo to the metronome.">
      <Split
        left={
          <ConsolePanel>
            <div className="flex items-center justify-between">
              <span className="text-micro uppercase text-white/60">{shown ? italian(shown) : 'Tap to begin'}</span>
              <Led on={run} label="Metronome" />
            </div>
            <div className="mt-3 flex justify-center">
              <LedReadout value={shown ? String(shown).padStart(3, '0') : '---'} unit="BPM" />
            </div>
            <div className="relative mx-auto mt-4 aspect-square w-full max-w-[300px]">
              <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden>
                {Array.from({ length: beats }, (_, i) => {
                  const a = (i / beats) * 2 * Math.PI - Math.PI / 2
                  const on = run && beat === i
                  return <circle key={i} cx={100 + R * 1.1 * Math.cos(a)} cy={100 + R * 1.1 * Math.sin(a)} r={on ? 9 : 6} fill={on ? (i === 0 && accent ? 'var(--color-led-amber)' : 'var(--color-led-green)') : 'rgb(255 255 255 / 0.18)'} style={on ? { filter: 'drop-shadow(0 0 6px currentColor)' } : undefined} />
                })}
              </svg>
              <button type="button" onPointerDown={(e) => { e.preventDefault(); void onTap() }} aria-label="Tap tempo pad"
                className="console-grain console-glow absolute inset-[14%] flex touch-manipulation select-none flex-col items-center justify-center rounded-full text-white shadow-knob active:shadow-console-inset">
                <span className="text-micro uppercase text-white/60">Tap</span>
                <span className="font-mono text-title font-bold tabular-nums">{bpm || '--'}</span>
              </button>
            </div>
            <div className="mt-4 flex items-center justify-between text-meta text-white/70">
              <span>Stability <span className="font-mono tabular-nums text-white">{stability == null ? '--' : `${stability}%`}</span></span>
              <button type="button" onClick={reset} className="inline-flex h-11 items-center gap-1 px-2 text-white/70 hover:text-white"><RotateCcw className="size-4" aria-hidden />Reset</button>
            </div>
          </ConsolePanel>
        }
        right={
          <div className="space-y-6">
            <div className="flex gap-3">
              <Button className="flex-1" variant="accent" size="lg" icon={run ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => (run ? stop() : send())}>
                {run ? 'Stop metronome' : 'Send to metronome'}
              </Button>
            </div>
            <div>
              <Label>Time signature</Label>
              <SegmentedControl<string> aria-label="Beats per bar" value={String(beats)} onChange={(v) => setBeats(Number(v))} options={[2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: `${n}/4` }))} />
              <div className="mt-3 flex items-center gap-3">
                <ToggleSwitch checked={accent} onChange={setAccent} label="Accent first beat" className="[&>span:first-child]:bg-ink-700" />
                <span className="text-meta text-fg-2">Accent beat one</span>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-3">
                <ToggleSwitch checked={trainer} onChange={setTrainer} label="Speed trainer" className="[&>span:first-child]:bg-ink-700" />
                <span className="text-body font-semibold">Speed trainer</span>
              </div>
              {trainer && (
                <div className="mt-3 space-y-3">
                  <div><p className="mb-1 text-meta text-fg-2">Increase by</p><div className="flex gap-2">{[2, 4, 5, 8].map((n) => <Chip key={n} selected={n === step} onClick={() => setStep(n)}>+{n} BPM</Chip>)}</div></div>
                  <div><p className="mb-1 text-meta text-fg-2">Every</p><div className="flex gap-2">{[1, 2, 4, 8].map((n) => <Chip key={n} selected={n === bars} onClick={() => setBars(n)}>{n} bar{n > 1 ? 's' : ''}</Chip>)}</div></div>
                  <div><p className="mb-1 text-meta text-fg-2">Up to</p><div className="flex flex-wrap gap-2">{[100, 120, 140, 160, 180, 200].map((n) => <Chip key={n} selected={n === maxBpm} onClick={() => setMaxBpm(n)}>{n}</Chip>)}</div></div>
                </div>
              )}
            </div>
            <div>
              <Label>Sync to a beat</Label>
              <Button variant="surface" icon={listening ? <Square className="fill-current" /> : <Mic />} onClick={() => void listen()}>{listening ? 'Stop listening' : 'Listen for a beat'}</Button>
              <p className="mt-2 max-w-[48ch] text-meta text-fg-2">Clap or play steadily near the mic. The BPM updates from the gaps between hits.</p>
              {err && <p className="mt-2 text-meta text-off" role="alert">{err}</p>}
            </div>
          </div>
        }
      />
    </ToolShell>
  )
}
