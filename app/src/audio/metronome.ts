import { getAudioContext, getMasterGain } from './context'

export type BeatCallback = (beat: number, audioTime: number, perfTime: number, sub: number) => void

export interface MetronomeOpts {
  /** Clicks per beat (1 = beats only, 2 = eighths, 3 = triplets…). Subdivision clicks are quieter and not reported unless `reportSubdivisions`. */
  subdivision?: number
  reportSubdivisions?: boolean
  volume?: number
}

export interface Metronome {
  /** beat passed to onBeat is 0-based within the bar (0 = downbeat). */
  start(bpm: number, beatsPerBar: number, onBeat?: (beat: number, time: number, perfTime: number) => void, opts?: MetronomeOpts): void
  stop(): void
  setBpm(b: number): void
  setSubdivision(n: number): void
  isRunning(): boolean
  /** Current bpm. */
  getBpm(): number
}

const LOOKAHEAD_MS = 25
const SCHEDULE_AHEAD_S = 0.1

interface LiveClick { o: OscillatorNode; g: GainNode }

function click(time: number, freq: number, vol: number): LiveClick {
  const ctx = getAudioContext()
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'square'
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, time)
  g.gain.exponentialRampToValueAtTime(vol, time + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05)
  o.connect(g).connect(getMasterGain())
  o.start(time)
  o.stop(time + 0.06)
  o.onended = () => {
    o.disconnect()
    g.disconnect()
  }
  return { o, g }
}

export function createMetronome(): Metronome {
  let bpm = 90
  let bpb = 4
  let sub = 1
  let reportSubs = false
  let vol = 0.35
  let running = false
  let timer: ReturnType<typeof setInterval> | undefined
  let nextTime = 0
  let beat = 0
  let subIdx = 0
  let cb: ((beat: number, time: number, perfTime: number) => void) | undefined
  const pending: ReturnType<typeof setTimeout>[] = []
  // clicks are scheduled up to SCHEDULE_AHEAD_S early: stop() must silence the ones already queued
  const live = new Set<LiveClick>()

  const schedule = () => {
    const ctx = getAudioContext()
    while (nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
      const t = nextTime
      const isDown = beat === 0 && subIdx === 0
      const isBeat = subIdx === 0
      const lc = click(t, isDown ? 1500 : isBeat ? 1000 : 700, isDown ? vol : isBeat ? vol * 0.7 : vol * 0.35)
      live.add(lc)
      lc.o.addEventListener('ended', () => live.delete(lc))
      if (cb && (isBeat || reportSubs)) {
        const perf = performance.now() + (t - ctx.currentTime) * 1000
        const b = beat
        const fn = cb
        const delay = Math.max(0, (t - ctx.currentTime) * 1000 - 5)
        const id = setTimeout(() => {
          fn(b, t, perf)
          const i = pending.indexOf(id)
          if (i >= 0) pending.splice(i, 1)
        }, delay)
        pending.push(id)
      }
      nextTime += 60 / bpm / sub
      subIdx++
      if (subIdx >= sub) {
        subIdx = 0
        beat = (beat + 1) % bpb
      }
    }
  }

  return {
    start(b, beatsPerBar, onBeat, opts) {
      if (running) this.stop()
      const ctx = getAudioContext()
      void ctx.resume()
      bpm = Math.max(20, Math.min(300, b))
      bpb = Math.max(1, beatsPerBar)
      sub = Math.max(1, Math.round(opts?.subdivision ?? 1))
      reportSubs = opts?.reportSubdivisions ?? false
      vol = opts?.volume ?? 0.35
      cb = onBeat
      beat = 0
      subIdx = 0
      nextTime = ctx.currentTime + 0.06
      running = true
      schedule()
      timer = setInterval(schedule, LOOKAHEAD_MS)
    },
    stop() {
      running = false
      if (timer) clearInterval(timer)
      timer = undefined
      pending.splice(0).forEach(clearTimeout)
      const now = getAudioContext().currentTime
      for (const { o, g } of live) {
        try {
          g.gain.cancelScheduledValues(now)
          g.gain.setValueAtTime(0, now)
          o.stop(now)
        } catch { /* already stopped */ }
      }
      live.clear()
    },
    setBpm(b) {
      bpm = Math.max(20, Math.min(300, b))
    },
    setSubdivision(n) {
      sub = Math.max(1, Math.round(n))
    },
    isRunning: () => running,
    getBpm: () => bpm,
  }
}

/**
 * Tap-tempo helper. Call `tap()` on each tap; returns estimated BPM (null until 2 taps).
 * Taps older than 2 s reset the sequence; uses the mean of the last 6 intervals.
 */
export function createTapTempo(): { tap(now?: number): number | null; reset(): void } {
  let taps: number[] = []
  return {
    tap(now = performance.now()) {
      if (taps.length && now - taps[taps.length - 1] > 2000) taps = []
      taps.push(now)
      if (taps.length > 7) taps.shift()
      if (taps.length < 2) return null
      const span = taps[taps.length - 1] - taps[0]
      return Math.round((60000 / (span / (taps.length - 1))) * 10) / 10
    },
    reset() {
      taps = []
    },
  }
}

/** Pure helper: bpm from tap timestamps (ms). */
export function tapTempo(timestamps: number[]): number | null {
  if (timestamps.length < 2) return null
  const span = timestamps[timestamps.length - 1] - timestamps[0]
  return span > 0 ? (60000 * (timestamps.length - 1)) / span : null
}
