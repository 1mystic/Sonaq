import type { NoteName } from '../types'
import { getAudioContext, getMasterGain } from './context'
import { midiToHz, noteToMidi } from './notes'

export type Timbre = 'piano' | 'voice' | 'sine'

export interface NoteOpts {
  /** Absolute AudioContext time to start at (default: now + 20 ms). */
  when?: number
  /** Linear gain 0–1 (default 0.5). */
  gain?: number
  timbre?: Timbre
}

export interface SequenceOpts extends NoteOpts {
  /** Beats each item lasts (default 1). */
  beatsPerItem?: number
  /** Fraction of the slot the note sounds for (default 0.92). */
  legato?: number
}

interface Handle {
  /** Fade out and stop quickly (or at `at`). */
  stop: (at?: number) => void
}

const active = new Set<Handle>()

function toMidi(n: NoteName | number): number {
  return typeof n === 'number' ? n : noteToMidi(n)
}

/** Schedule one tone. Returns a handle for early stop. All envelopes avoid clicks. */
function scheduleTone(midi: number, start: number, dur: number, gain: number, timbre: Timbre): Handle {
  const ctx = getAudioContext()
  const hz = midiToHz(midi)
  const out = ctx.createGain()
  out.gain.value = 0
  out.connect(getMasterGain())
  const oscs: OscillatorNode[] = []
  const extra: AudioNode[] = [out]
  const FLOOR = 0.0001
  const d = Math.max(0.05, dur)
  let end: number

  const mk = (type: OscillatorType, freq: number, detuneCents = 0): OscillatorNode => {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    o.detune.value = detuneCents
    oscs.push(o)
    return o
  }

  if (timbre === 'piano') {
    const rel = 0.12
    end = start + d + rel
    const partials: [number, number, number][] = [[1, 1, 0], [2, 0.38, 4], [3, 0.14, -5]]
    // brighter decay for low notes is approximated by shorter decay on higher notes
    const decayTo = start + Math.max(d, 0.2) + rel
    out.gain.setValueAtTime(FLOOR, start)
    out.gain.linearRampToValueAtTime(gain * 0.6, start + 0.008)
    out.gain.exponentialRampToValueAtTime(gain * 0.12, start + Math.min(d, 0.9))
    out.gain.exponentialRampToValueAtTime(FLOOR, decayTo)
    for (const [mult, g, det] of partials) {
      const o = mk(mult === 1 ? 'triangle' : 'sine', hz * mult, det)
      const pg = ctx.createGain()
      pg.gain.value = g
      o.connect(pg).connect(out)
      extra.push(pg)
    }
    end = decayTo
  } else if (timbre === 'voice') {
    const att = 0.045
    const rel = 0.09
    end = start + d + rel
    out.gain.setValueAtTime(FLOOR, start)
    out.gain.linearRampToValueAtTime(gain * 0.8, start + att)
    out.gain.setValueAtTime(gain * 0.8, start + Math.max(att, d))
    out.gain.linearRampToValueAtTime(0, end)
    const saw = mk('sawtooth', hz)
    // vibrato: starts after 300 ms
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 5.4
    oscs.push(lfo)
    const depth = ctx.createGain()
    depth.gain.setValueAtTime(0, start)
    depth.gain.setValueAtTime(0, start + 0.3)
    depth.gain.linearRampToValueAtTime(14, start + 0.8) // cents
    lfo.connect(depth).connect(saw.detune)
    extra.push(depth)
    // formants ~ "ah": F1 ≈ 800 Hz, F2 ≈ 1200 Hz
    const f1 = ctx.createBiquadFilter()
    f1.type = 'bandpass'; f1.frequency.value = 800; f1.Q.value = 5
    const f2 = ctx.createBiquadFilter()
    f2.type = 'bandpass'; f2.frequency.value = 1200; f2.Q.value = 6
    const g1 = ctx.createGain(); g1.gain.value = 1.4
    const g2 = ctx.createGain(); g2.gain.value = 0.9
    const body = ctx.createGain(); body.gain.value = 0.25 // keep some fundamental
    saw.connect(f1).connect(g1).connect(out)
    saw.connect(f2).connect(g2).connect(out)
    saw.connect(body).connect(out)
    extra.push(f1, f2, g1, g2, body)
  } else {
    const att = 0.015
    const rel = 0.06
    end = start + d + rel
    out.gain.setValueAtTime(FLOOR, start)
    out.gain.linearRampToValueAtTime(gain, start + att)
    out.gain.setValueAtTime(gain, start + Math.max(att, d))
    out.gain.linearRampToValueAtTime(0, end)
    mk('sine', hz).connect(out)
  }

  oscs.forEach((o) => {
    o.start(start)
    o.stop(end + 0.05)
  })
  const handle: Handle = {
    stop: (at) => {
      const t = Math.max(at ?? ctx.currentTime, ctx.currentTime)
      out.gain.cancelScheduledValues(t)
      out.gain.setValueAtTime(out.gain.value, t)
      out.gain.linearRampToValueAtTime(0, t + 0.04)
      oscs.forEach((o) => {
        try { o.stop(t + 0.06) } catch { /* already stopped */ }
      })
    },
  }
  active.add(handle)
  oscs[0].onended = () => {
    active.delete(handle)
    extra.forEach((n) => n.disconnect())
    oscs.forEach((o) => o.disconnect())
  }
  return handle
}

export function playNote(n: NoteName | number, durSec = 1, opts: NoteOpts = {}): void {
  const ctx = getAudioContext()
  void ctx.resume()
  scheduleTone(toMidi(n), opts.when ?? ctx.currentTime + 0.02, durSec, opts.gain ?? 0.5, opts.timbre ?? 'piano')
}

export function playChord(notes: NoteName[], durSec = 1.5, opts: NoteOpts = {}): void {
  const ctx = getAudioContext()
  void ctx.resume()
  const when = opts.when ?? ctx.currentTime + 0.02
  const g = (opts.gain ?? 0.5) / Math.sqrt(Math.max(1, notes.length))
  for (const n of notes) scheduleTone(noteToMidi(n), when, durSec, g, opts.timbre ?? 'piano')
}

/**
 * Play items one per slot (slot = 60/bpm × beatsPerItem seconds). null = rest, NoteName[] = chord.
 * Everything is scheduled up front on the audio clock. `done` resolves when finished or stopped.
 */
export function playSequence(
  items: (NoteName | NoteName[] | null)[],
  bpm: number,
  opts: SequenceOpts = {},
): { stop(): void; done: Promise<void> } {
  const ctx = getAudioContext()
  void ctx.resume()
  const slot = (60 / Math.max(1, bpm)) * (opts.beatsPerItem ?? 1)
  const start = opts.when ?? ctx.currentTime + 0.05
  const timbre = opts.timbre ?? 'piano'
  const base = opts.gain ?? 0.5
  const handles: Handle[] = []
  items.forEach((it, i) => {
    if (it === null) return
    const t = start + i * slot
    const dur = slot * (opts.legato ?? 0.92)
    if (Array.isArray(it)) {
      const g = base / Math.sqrt(Math.max(1, it.length))
      for (const n of it) handles.push(scheduleTone(noteToMidi(n), t, dur, g, timbre))
    } else handles.push(scheduleTone(noteToMidi(it), t, dur, base, timbre))
  })
  const total = start + items.length * slot
  let finish: () => void = () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  const done = new Promise<void>((resolve) => {
    finish = () => {
      if (timer) clearTimeout(timer)
      resolve()
    }
    timer = setTimeout(finish, Math.max(0, (total - ctx.currentTime) * 1000) + 60)
  })
  return {
    stop() {
      handles.forEach((h) => h.stop())
      finish()
    },
    done,
  }
}

/** Sustained tanpura-like drone: root + fifth + lower octave. Returns a stop function. */
export function startDrone(n: NoteName): () => void {
  const ctx = getAudioContext()
  void ctx.resume()
  const m = noteToMidi(n)
  const now = ctx.currentTime
  const out = ctx.createGain()
  out.gain.setValueAtTime(0, now)
  out.gain.linearRampToValueAtTime(0.22, now + 0.6)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 1400
  lp.connect(out).connect(getMasterGain())
  const oscs: OscillatorNode[] = []
  const parts: [number, number, OscillatorType][] = [[0, 1, 'triangle'], [7, 0.55, 'triangle'], [-12, 0.7, 'sine'], [12, 0.2, 'sine']]
  for (const [semi, g, type] of parts) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = midiToHz(m + semi)
    const og = ctx.createGain()
    og.gain.value = g
    o.connect(og).connect(lp)
    o.start(now)
    oscs.push(o)
  }
  let stopped = false
  const handle: Handle = {
    stop: () => {
      if (stopped) return
      stopped = true
      const t = ctx.currentTime
      out.gain.cancelScheduledValues(t)
      out.gain.setValueAtTime(out.gain.value, t)
      out.gain.linearRampToValueAtTime(0, t + 0.3)
      oscs.forEach((o) => o.stop(t + 0.35))
      active.delete(handle)
    },
  }
  active.add(handle)
  return handle.stop
}

/** Stop every sounding/scheduled note and drone with a short fade. */
export function stopAll(): void {
  for (const h of [...active]) h.stop()
  active.clear()
}
