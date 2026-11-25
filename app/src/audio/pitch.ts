import { PitchDetector } from 'pitchy'
import type { PitchFrame } from '../types'
import { getAudioContext, resumeAudio } from './context'
import { hzToMidi, midiToNote } from './notes'
import { feedVoiceMap } from '../voicemap/capture'

let rmsGate = 0.01
/** Set the silence gate (linear RMS, 0–1). Default 0.01. */
export function setRmsGate(v: number): void {
  rmsGate = Math.max(0, v)
}
export function getRmsGate(): number {
  return rmsGate
}

export const CLARITY_GATE = 0.88
export const MIN_HZ = 60
export const MAX_HZ = 1400

export const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
}

/** Request the mic with friendly errors. */
export async function openMic(): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    const secure = typeof window !== 'undefined' && window.isSecureContext === false
    throw new Error(
      secure
        ? 'Microphone needs a secure connection (HTTPS or localhost).'
        : 'This browser does not support microphone access.',
    )
  }
  try {
    return await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS)
  } catch (e) {
    const name = e instanceof DOMException ? e.name : ''
    if (name === 'NotAllowedError' || name === 'SecurityError')
      throw new Error('Microphone permission was denied. Allow mic access in your browser settings and try again.')
    if (name === 'NotFoundError' || name === 'OverconstrainedError')
      throw new Error('No microphone found. Connect one and try again.')
    if (name === 'NotReadableError') throw new Error('The microphone is in use by another app.')
    throw new Error('Could not start the microphone.')
  }
}

export function rmsOf(buf: Float32Array): number {
  let s = 0
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]
  return Math.sqrt(s / buf.length)
}

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y)
  return s[Math.floor(s.length / 2)]
}

/**
 * Start live pitch tracking. Emits one PitchFrame per animation frame.
 * Resolves to a stop function (stops tracks, disconnects nodes).
 */
export async function startPitch(onFrame: (f: PitchFrame) => void): Promise<() => void> {
  const stream = await openMic()
  let stopped = false
  let raf = 0
  try {
    await resumeAudio()
    const ctx = getAudioContext()
    const src = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    analyser.smoothingTimeConstant = 0
    src.connect(analyser) // not connected to destination: no feedback
    const buf = new Float32Array(analyser.fftSize)
    const detector = PitchDetector.forFloat32Array(analyser.fftSize)
    const recent: number[] = []
    let lastMidi: number | null = null
    let pendingJump: { midi: number; n: number } | null = null

    const tick = () => {
      if (stopped) return
      raf = requestAnimationFrame(tick)
      analyser.getFloatTimeDomainData(buf)
      const rms = rmsOf(buf)
      const t = performance.now()
      let hz: number | null = null
      let clarity = 0
      if (rms >= rmsGate) {
        const [p, c] = detector.findPitch(buf, ctx.sampleRate)
        clarity = c
        if (c >= CLARITY_GATE && p >= MIN_HZ && p <= MAX_HZ) hz = p
      }
      let midi: number | null = null
      if (hz !== null) {
        let m = hzToMidi(hz)
        // octave-jump guard: a sudden ≥10 semitone leap must persist 3 frames to be accepted
        if (lastMidi !== null && Math.abs(m - lastMidi) >= 10) {
          if (pendingJump && Math.abs(pendingJump.midi - m) < 1.5) pendingJump.n++
          else pendingJump = { midi: m, n: 1 }
          if (pendingJump.n < 3) m = NaN
          else {
            pendingJump = null
            recent.length = 0
          }
        } else pendingJump = null
        if (!Number.isNaN(m)) {
          recent.push(m)
          if (recent.length > 5) recent.shift()
          midi = median(recent)
          lastMidi = midi
        }
      }
      if (midi === null) {
        if (hz === null) {
          // silence/unvoiced: drop smoothing history after a short gap
          if (recent.length) recent.shift()
          if (!recent.length) lastMidi = null
        }
        onFrame({ t, hz: null, clarity, midi: null, note: null, cents: 0, rms })
        return
      }
      const nearest = Math.round(midi)
      const frame: PitchFrame = {
        t,
        hz: 440 * Math.pow(2, (midi - 69) / 12),
        clarity,
        midi,
        note: midiToNote(nearest),
        cents: (midi - nearest) * 100,
        rms,
      }
      feedVoiceMap(frame) // Voice Map sink: cheap, throttled, never throws
      onFrame(frame)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      if (stopped) return
      stopped = true
      cancelAnimationFrame(raf)
      src.disconnect()
      stream.getTracks().forEach((t) => t.stop())
    }
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop())
    throw e
  }
}

/**
 * Calibration: listen to the room for `ms` and suggest an RMS gate
 * (≈ 3× the 95th-percentile noise level, clamped to 0.005–0.05).
 */
export async function measureNoiseFloor(ms = 1500): Promise<number> {
  const stream = await openMic()
  try {
    await resumeAudio()
    const ctx = getAudioContext()
    const src = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    src.connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    const vals: number[] = []
    const end = performance.now() + ms
    await new Promise<void>((resolve) => {
      const step = () => {
        analyser.getFloatTimeDomainData(buf)
        vals.push(rmsOf(buf))
        if (performance.now() < end) requestAnimationFrame(step)
        else resolve()
      }
      step()
    })
    src.disconnect()
    vals.sort((a, b) => a - b)
    const p95 = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.95))] ?? 0
    return Math.max(0.005, Math.min(0.05, p95 * 3))
  } finally {
    stream.getTracks().forEach((t) => t.stop())
  }
}
