import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { motion } from 'motion/react'
import { Button, Card, Select, ToggleSwitch } from '@/ui'
import { getAudioContext, getMasterGain, resumeAudio } from '@/audio'
import { playPluck } from '@/audio/indian/synth'
import { RAGAS, getRaga } from '@/audio/indian/ragas'
import { swaraHz, swaraName } from '@/audio/indian/theory'
import { Label, Split, ToolShell } from '../shared'
import { useSa } from '../indianStore'
import { RangeRow, SaControls, SwaraLabel, SwaraLegend } from '../indianUi'

const LOW = -5 // Pa of the lower octave
const HIGH = 19 // Pa of the upper octave

export default function SwarmandalTool() {
  const { saHz, intonation } = useSa()
  const [ragaId, setRagaId] = useState('yaman')
  const [sympathetic, setSympathetic] = useState(true)
  const [ring, setRing] = useState(5)
  const [vib, setVib] = useState<Record<number, { n: number; amp: number }>>({})
  const raga = getRaga(ragaId)
  const strings = useMemo(() => {
    const out: number[] = []
    for (let s = LOW; s <= HIGH; s++) if (raga.swaras.includes(((s % 12) + 12) % 12)) out.push(s)
    return out
  }, [raga])
  const area = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const lastIdx = useRef(-1)
  const sources = useRef(new Set<AudioBufferSourceNode>())
  const live = useRef({ saHz, intonation, strings, sympathetic, ring })
  live.current = { saHz, intonation, strings, sympathetic, ring }

  const hzOf = (semi: number) => swaraHz(live.current.saHz, semi, live.current.intonation)

  const pluck = (i: number, gain = 0.32, delay = 0.01, amp = 1) => {
    const s = live.current.strings[i]
    if (s == null) return
    const ctx = getAudioContext()
    const src = playPluck(ctx, getMasterGain(), hzOf(s), ctx.currentTime + delay, { gain, ring: live.current.ring, dur: Math.min(5, live.current.ring * 0.9), bright: 0.55, seed: i + 3 })
    sources.current.add(src)
    src.addEventListener('ended', () => sources.current.delete(src))
    setVib((v) => ({ ...v, [i]: { n: (v[i]?.n ?? 0) + 1, amp } }))
  }
  const ping = (i: number) => {
    void resumeAudio()
    pluck(i)
    if (!live.current.sympathetic) return
    // strings an octave or a fifth away from the plucked one ring sympathetically, softly and a moment later
    const base = live.current.strings[i]
    live.current.strings.forEach((s, j) => {
      const d = Math.abs(s - base)
      if (j !== i && (d === 12 || d === 24 || d === 7 || d === 19)) pluck(j, 0.07, 0.04, 0.35)
    })
  }

  const indexAt = (clientX: number) => {
    const r = area.current!.getBoundingClientRect()
    const n = live.current.strings.length
    return Math.max(0, Math.min(n - 1, Math.floor(((clientX - r.left) / r.width) * n)))
  }
  const onDown = (e: React.PointerEvent) => {
    dragging.current = true
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const i = indexAt(e.clientX)
    lastIdx.current = i
    ping(i)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!dragging.current) return
    const i = indexAt(e.clientX)
    if (i === lastIdx.current) return
    // a fast swipe can skip strings: play every one that was crossed
    const step = i > lastIdx.current ? 1 : -1
    for (let k = lastIdx.current + step; step > 0 ? k <= i : k >= i; k += step) ping(k)
    lastIdx.current = i
  }
  const onUp = () => { dragging.current = false; lastIdx.current = -1 }

  const strum = (dir: 1 | -1) => {
    void resumeAudio()
    const n = live.current.strings.length
    const order = Array.from({ length: n }, (_, i) => (dir > 0 ? i : n - 1 - i))
    order.forEach((i, k) => window.setTimeout(() => ping(i), k * 45))
  }
  useEffect(() => () => { for (const s of sources.current) { try { s.stop() } catch { /* ended */ } } }, [])

  const n = strings.length
  return (
    <ToolShell title="Swarmandal" lead="A bed of strings tuned to your raga. Tap one, or swipe across them for a glissando.">
      <Split
        left={
          <Card variant="hero" className="p-3 md:p-5">
            <div
              ref={area}
              role="group"
              aria-label="Swarmandal strings"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className="relative flex h-64 touch-none select-none rounded-xl bg-[linear-gradient(180deg,#2c2e3a,#1c1e26)] px-1 shadow-[inset_0_2px_14px_rgba(0,0,0,0.45)] sm:h-80 lg:h-96"
            >
              {strings.map((s, i) => (
                <div key={s} className="relative flex-1" data-string={swaraName(s, true)}>
                  <motion.span
                    key={vib[i]?.n ?? 0}
                    aria-hidden
                    className="absolute bottom-8 top-3 left-1/2 w-[2px] -translate-x-1/2 rounded-full bg-[var(--color-flare)] shadow-[0_0_6px_rgba(232,176,140,0.45)]"
                    style={{ opacity: s % 12 === 0 ? 1 : 0.7 }}
                    initial={vib[i] ? { x: 3 * vib[i].amp } : false}
                    animate={{ x: [3 * (vib[i]?.amp ?? 0), -2.5 * (vib[i]?.amp ?? 0), 1.8 * (vib[i]?.amp ?? 0), -1 * (vib[i]?.amp ?? 0), 0] }}
                    transition={{ duration: 0.9 * (0.4 + (vib[i]?.amp ?? 0)), ease: 'easeOut' }}
                  />
                  <span className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center text-[9px] text-white/85 sm:text-micro">
                    <SwaraLabel semi={s} plain />
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="surface" icon={<ArrowUp />} onClick={() => strum(1)}>Strum up</Button>
              <Button size="sm" variant="surface" icon={<ArrowDown />} onClick={() => strum(-1)}>Strum down</Button>
              <span className="text-meta text-fg-2">{n} strings, {raga.name}</span>
            </div>
          </Card>
        }
        right={
          <div className="space-y-6">
            <div>
              <Label>Raga</Label>
              <Select
                aria-label="Raga"
                value={ragaId}
                onChange={setRagaId}
                options={RAGAS.map((r) => ({ value: r.id, label: r.name, description: `${r.tradition} · ${r.time}` }))}
              />
              <p className="mt-2 max-w-[52ch] text-meta text-fg-2">Strings are tuned only to the notes of the raga, from lower Pa to upper Pa, the way a swarmandal is set for a performance.</p>
            </div>
            <SaControls />
            <div>
              <div className="flex items-center justify-between">
                <span className="text-body">Sympathetic ring</span>
                <ToggleSwitch checked={sympathetic} onChange={setSympathetic} label="Sympathetic ring" className="[&>span:first-child]:bg-ink-700" />
              </div>
              <p className="text-meta text-fg-2">Plucking a string softly sets its octave and fifth ringing, as on a real instrument.</p>
            </div>
            <RangeRow id="sw-ring" label="Ring length" value={ring} min={2} max={9} onChange={setRing} text={`${ring} s`} />
            <SwaraLegend />
          </div>
        }
      />
    </ToolShell>
  )
}
