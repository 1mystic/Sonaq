/* Looping synthetic pitch demo: a sine-ish melody with vibrato following target bars.
   Used on the landing hero and the auth brand panel. Pure visual, no audio, no mic. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { PitchTrace, cn } from '@/ui'
import type { PitchTarget } from '@/ui'
import type { PitchFrame } from '@/types'

const NOTE_MS = 1500
const MELODY = [55, 57, 59, 60, 62, 60, 59, 57] // G3 A3 B3 C4 D4 C4 B3 A3
const LOOP_MS = NOTE_MS * MELODY.length
const WINDOW = 6000
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const label = (m: number) => NAMES[m % 12] + (Math.floor(m / 12) - 1)

const targetMidi = (t: number) => MELODY[Math.floor((((t % LOOP_MS) + LOOP_MS) % LOOP_MS) / NOTE_MS)]

function voiceAt(t: number): PitchFrame | null {
  const into = ((t % NOTE_MS) + NOTE_MS) % NOTE_MS
  if (into > NOTE_MS - 140) return null // short breath between notes
  const m = targetMidi(t)
  const prev = MELODY[(Math.floor((((t % LOOP_MS) + LOOP_MS) % LOOP_MS) / NOTE_MS) + MELODY.length - 1) % MELODY.length]
  const glide = into < 180 ? (1 - into / 180) ** 2 * (prev - m) * 0.8 : 0 // scoop in from the last note
  const vib = into > 350 ? Math.sin((t / 1000) * Math.PI * 2 * 5.4) * 0.22 * Math.min(1, (into - 350) / 500) : 0
  const drift = Math.sin(t / 900 + m) * 0.08
  const midi = m + glide + vib + drift
  const near = Math.round(midi)
  return { t, hz: 440 * 2 ** ((midi - 69) / 12), clarity: 0.95, midi, note: label(near), cents: (midi - near) * 100, rms: 0.4 }
}

function buildFrames(now: number): PitchFrame[] {
  const out: PitchFrame[] = []
  for (let t = Math.floor((now - WINDOW) / 40) * 40; t <= now; t += 40) {
    const f = voiceAt(t)
    if (f) out.push(f)
    else out.push({ t, hz: null, clarity: 0, midi: null, note: null, cents: 0, rms: 0 })
  }
  return out
}

function buildTargets(now: number): PitchTarget[] {
  const first = Math.floor((now - WINDOW) / NOTE_MS)
  const out: PitchTarget[] = []
  for (let i = first; i <= first + Math.ceil((WINDOW * 1.4) / NOTE_MS) + 1; i++) {
    const m = MELODY[((i % MELODY.length) + MELODY.length) % MELODY.length]
    out.push({ midi: m, start: i * NOTE_MS + 60, end: (i + 1) * NOTE_MS - 100 })
  }
  return out
}

export function PitchDemo({ height = 260, className }: { height?: number; className?: string }) {
  const reduce = useReducedMotion()
  const [now, setNow] = useState(reduce ? 5200 : 4200)
  const host = useRef<HTMLDivElement>(null)
  const visible = useRef(true)

  useEffect(() => {
    const el = host.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (reduce) return
    let raf = 0
    let last = 0
    const t0 = performance.now() - 4200
    const tick = (ts: number) => {
      raf = requestAnimationFrame(tick)
      if (!visible.current || ts - last < 33) return
      last = ts
      setNow(ts - t0)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduce])

  const frames = useMemo(() => buildFrames(now), [now])
  const targets = useMemo(() => buildTargets(now), [now])
  return (
    <div ref={host} className={cn('overflow-hidden rounded-xl', className)} role="img" aria-label="Animated demo of a pitch trace following target notes">
      <PitchTrace frames={frames} targets={targets} now={now} windowMs={WINDOW} minMidi={52} maxMidi={65} height={height} />
    </div>
  )
}
