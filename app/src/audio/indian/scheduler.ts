/* Look-ahead tala scheduler, the same pattern as the metronome: a 25 ms timer schedules every matra that
   falls inside the next 100 ms on the audio clock, so timing never depends on timer jitter. */
import { getAudioContext, getMasterGain } from '../context'
import { playBol } from './synth'
import type { Tala } from './talas'

export type Accent = 'sam' | 'tali' | 'khali' | 'normal'

export interface TalaDeps {
  now(): number
  /** Schedule one matra. `when` is an absolute audio time, `dur` the slot length in seconds. */
  play(bol: string, when: number, dur: number, matra: number, accent: Accent): void
}

export interface TalaSchedulerState {
  tala: Tala
  /** Matras per minute at 1x. */
  tempo: number
  /** Laya multiplier (1, 2 or 4): dugun and chaugun. */
  mult: number
  saHz: number
  volume: number
}

export interface TalaScheduler {
  start(): void
  stop(): void
  set(p: Partial<TalaSchedulerState>): void
  isRunning(): boolean
  /** Seconds per matra for the current settings. */
  step(): number
}

const LOOKAHEAD_MS = 25
const SCHEDULE_AHEAD_S = 0.1

export const stepSeconds = (tempo: number, mult: number) => 60 / (tempo * mult)

export function accentOf(t: Tala, matra1: number): Accent {
  if (matra1 === t.sam && !t.khali.includes(matra1)) return 'sam'
  if (t.khali.includes(matra1)) return 'khali'
  return t.tali.includes(matra1) ? 'tali' : 'normal'
}
const LEVEL: Record<Accent, number> = { sam: 1, tali: 0.88, normal: 0.74, khali: 0.6 }

export function createTalaScheduler(
  initial: TalaSchedulerState,
  onMatra?: (matra0: number, audioTime: number, perfTime: number) => void,
  deps?: TalaDeps,
): TalaScheduler {
  let s = { ...initial }
  let running = false
  let timer: ReturnType<typeof setInterval> | undefined
  let next = 0
  let idx = 0
  let bus: GainNode | null = null
  const pending: ReturnType<typeof setTimeout>[] = []

  const d: TalaDeps = deps ?? {
    now: () => getAudioContext().currentTime,
    play: (bol, when, dur, _m, accent) => {
      if (!bus) return
      playBol(getAudioContext(), bus, bol, when, dur, { saHz: s.saHz, gain: LEVEL[accent] * 0.8 })
    },
  }

  const tick = () => {
    const now = d.now()
    while (next < now + SCHEDULE_AHEAD_S) {
      const t = next
      const i = idx
      const dur = stepSeconds(s.tempo, s.mult)
      d.play(s.tala.theka[i], t, dur, i, accentOf(s.tala, i + 1))
      if (onMatra) {
        const perf = performance.now() + (t - now) * 1000
        const delay = Math.max(0, (t - now) * 1000 - 5)
        const id = setTimeout(() => {
          onMatra(i, t, perf)
          const k = pending.indexOf(id)
          if (k >= 0) pending.splice(k, 1)
        }, delay)
        pending.push(id)
      }
      next += dur
      idx = (idx + 1) % s.tala.matras
    }
  }

  return {
    start() {
      if (running) return
      running = true
      if (!deps) {
        const ctx = getAudioContext()
        void ctx.resume()
        bus = ctx.createGain()
        bus.gain.value = s.volume
        bus.connect(getMasterGain())
      }
      next = d.now() + 0.06
      idx = 0
      tick()
      timer = setInterval(tick, LOOKAHEAD_MS)
    },
    stop() {
      if (!running) return
      running = false
      if (timer) clearInterval(timer)
      timer = undefined
      pending.splice(0).forEach(clearTimeout)
      if (bus) {
        const b = bus
        const t = getAudioContext().currentTime
        b.gain.cancelScheduledValues(t)
        b.gain.setValueAtTime(b.gain.value, t)
        b.gain.linearRampToValueAtTime(0, t + 0.03)
        setTimeout(() => b.disconnect(), 1500)
        bus = null
      }
    },
    isRunning: () => running,
    step: () => stepSeconds(s.tempo, s.mult),
    set(p) {
      const prevTala = s.tala
      s = { ...s, ...p }
      if (p.tala && p.tala !== prevTala) idx = 0
      if (p.volume != null && bus) bus.gain.setTargetAtTime(s.volume, getAudioContext().currentTime, 0.04)
    },
  }
}
