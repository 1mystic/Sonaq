/**
 * Pure, DOM-free analysis core (runs in a Worker, the main thread or Node).
 * Frame settings mirror audio/pitch.ts: 2048 window, clarity gate 0.88, 60..1400 Hz.
 */
import { PitchDetector } from 'pitchy'
import type { LoudnessSummary, PitchSummary, SpeechSummary, TakeAnalysis, TakeKind, VibratoSummary } from './types'

const WINDOW = 2048
const CLARITY_GATE = 0.88
const MIN_HZ = 60
const MAX_HZ = 1400
const BASE_RMS_GATE = 0.01
const TRACK_HZ = 20

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const midiName = (m: number) => {
  const r = Math.round(m)
  return `${SHARPS[((r % 12) + 12) % 12]}${Math.floor(r / 12) - 1}`
}
const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
const hzMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440)
const NOTE_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
export function noteNameToMidi(n: string): number | null {
  const m = /^([A-Ga-g])([#b]*)(-?\d+)$/.exec(n.trim())
  if (!m) return null
  let pc = NOTE_PC[m[1].toUpperCase()]
  for (const c of m[2]) pc += c === '#' ? 1 : -1
  return pc + (parseInt(m[3], 10) + 1) * 12
}

function sortedCopy(a: number[]): number[] {
  return [...a].sort((x, y) => x - y)
}
function pct(sorted: number[], p: number): number {
  if (!sorted.length) return 0
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))
  return sorted[i]
}
const median = (a: number[]) => pct(sortedCopy(a), 0.5)
const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-6))

function movingAverage(a: (number | null)[], radius: number): (number | null)[] {
  const out: (number | null)[] = new Array(a.length).fill(null)
  for (let i = 0; i < a.length; i++) {
    if (a[i] === null) continue
    let s = 0
    let n = 0
    for (let j = Math.max(0, i - radius); j <= Math.min(a.length - 1, i + radius); j++) {
      const v = a[j]
      if (v !== null) {
        s += v
        n++
      }
    }
    out[i] = s / n
  }
  return out
}

interface Note { start: number; end: number } // frame indices, end exclusive

export interface AnalyzeOptions {
  kind: TakeKind
  targetNote?: string
  onProgress?: (frac: number) => void
}

export function analyzeSamples(samples: Float32Array, sampleRate: number, opts: AnalyzeOptions): TakeAnalysis {
  const durationSec = samples.length / sampleRate
  const hop = Math.max(1, Math.round(sampleRate * 0.01))
  const hopSec = hop / sampleRate
  const nFrames = Math.max(0, Math.floor((samples.length - WINDOW) / hop) + 1)

  // ---- loudness, clipping ----
  let clipEvents = 0
  let run = 0
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i])
    if (a > peak) peak = a
    if (a >= 0.99) {
      run++
      if (run === 3) clipEvents++
    } else run = 0
  }

  // ---- per-frame rms (window) and pitch ----
  const rms = new Float32Array(nFrames)
  for (let f = 0; f < nFrames; f++) {
    let s = 0
    const o = f * hop
    for (let i = 0; i < WINDOW; i++) s += samples[o + i] * samples[o + i]
    rms[f] = Math.sqrt(s / WINDOW)
  }
  const rmsSorted = sortedCopy(Array.from(rms))
  const gate = Math.max(BASE_RMS_GATE, Math.min(0.04, pct(rmsSorted, 0.1) * 2))

  const detector = PitchDetector.forFloat32Array(WINDOW)
  const raw: (number | null)[] = new Array(nFrames).fill(null)
  const buf = new Float32Array(WINDOW)
  for (let f = 0; f < nFrames; f++) {
    if (rms[f] >= gate) {
      buf.set(samples.subarray(f * hop, f * hop + WINDOW))
      const [p, c] = detector.findPitch(buf, sampleRate)
      if (c >= CLARITY_GATE && p >= MIN_HZ && p <= MAX_HZ) raw[f] = hzMidi(p)
    }
    if (opts.onProgress && f % 400 === 0) opts.onProgress(f / Math.max(1, nFrames))
  }
  opts.onProgress?.(1)

  // 5-frame median smoothing over voiced neighbours, drop isolated octave glitches
  const midi: (number | null)[] = raw.map((v, i) => {
    if (v === null) return null
    const w: number[] = []
    for (let j = Math.max(0, i - 2); j <= Math.min(nFrames - 1, i + 2); j++) {
      const x = raw[j]
      if (x !== null) w.push(x)
    }
    const m = median(w)
    return Math.abs(v - m) > 6 && w.length >= 3 ? null : v
  })
  const voicedIdx: number[] = []
  midi.forEach((v, i) => v !== null && voicedIdx.push(i))
  const voicedVals = voicedIdx.map((i) => midi[i] as number)
  const active = Array.from(rms, (r) => r >= gate)
  const activeCount = active.filter(Boolean).length

  // ---- pitch summary ----
  let pitch: PitchSummary | null = null
  if (voicedVals.length >= 10) {
    const s = sortedCopy(voicedVals)
    const med = pct(s, 0.5)
    const lo = pct(s, 0.05)
    const hi = pct(s, 0.95)
    const step = Math.max(1, Math.round(1 / TRACK_HZ / hopSec))
    const track: (number | null)[] = []
    for (let i = 0; i < nFrames; i += step) {
      const w: number[] = []
      for (let j = i; j < Math.min(nFrames, i + step); j++) {
        const v = midi[j]
        if (v !== null) w.push(v)
      }
      track.push(w.length >= Math.ceil(step / 3) ? Math.round(median(w) * 100) / 100 : null)
    }
    pitch = {
      trackHz: 1 / (step * hopSec),
      track,
      medianMidi: med,
      medianHz: midiHz(med),
      medianNote: midiName(med),
      lowMidi: lo,
      highMidi: hi,
      lowNote: midiName(lo),
      highNote: midiName(hi),
      spanSemitones: Math.round((hi - lo) * 10) / 10,
    }
  }

  // ---- note segmentation (voiced runs split on pitch jumps) ----
  const filled: (number | null)[] = midi.slice()
  // bridge gaps up to 3 frames so a flicker does not split a note
  for (let i = 1; i < nFrames; i++) {
    if (filled[i] === null && filled[i - 1] !== null) {
      let j = i
      while (j < nFrames && filled[j] === null) j++
      if (j < nFrames && j - i <= 3 && Math.abs((filled[j] as number) - (filled[i - 1] as number)) < 0.6) {
        for (let k = i; k < j; k++) filled[k] = filled[i - 1]
      }
    }
  }
  const smooth = movingAverage(filled, 7)
  const notes: Note[] = []
  {
    let i = 0
    while (i < nFrames) {
      if (smooth[i] === null) { i++; continue }
      let start = i
      let sum = smooth[i] as number
      let n = 1
      let off = 0
      let j = i + 1
      while (j < nFrames && smooth[j] !== null) {
        const mean = sum / n
        if (Math.abs((smooth[j] as number) - mean) > 0.6) {
          off++
          if (off >= 3) {
            notes.push({ start, end: j - 2 })
            start = j - 2
            sum = 0
            n = 0
            off = 0
            for (let k = start; k <= j; k++) { sum += smooth[k] as number; n++ }
          }
        } else {
          off = 0
          sum += smooth[j] as number
          n++
        }
        j++
      }
      notes.push({ start, end: j })
      i = j
    }
  }
  const minNote = Math.round(0.6 / hopSec)
  const sustained = notes.filter((n) => n.end - n.start >= minNote)

  // ---- stability + vibrato (not for speech) ----
  let stabilityCents: number | null = null
  let vibrato: VibratoSummary | null = null
  if (opts.kind !== 'speaking' && sustained.length) {
    const devs: number[] = []
    const rates: number[] = []
    const extents: number[] = []
    for (const nt of sustained) {
      const seg: number[] = []
      for (let i = nt.start; i < nt.end; i++) if (smooth[i] !== null) seg.push(smooth[i] as number)
      const segMed = median(seg)
      for (const v of seg) devs.push(Math.abs(v - segMed) * 100)
      // vibrato: raw midi minus a 400 ms moving average, then zero crossings
      const rawSeg: (number | null)[] = []
      for (let i = nt.start; i < nt.end; i++) rawSeg.push(filled[i])
      const trend = movingAverage(rawSeg, 20)
      const dev: number[] = []
      for (let i = 0; i < rawSeg.length; i++) {
        if (rawSeg[i] !== null && trend[i] !== null) dev.push(((rawSeg[i] as number) - (trend[i] as number)) * 100)
      }
      if (dev.length < minNote) continue
      const cross: number[] = []
      for (let i = 1; i < dev.length; i++) if (dev[i - 1] < 0 !== dev[i] < 0) cross.push(i)
      if (cross.length < 5) continue
      const half = cross.slice(1).map((c, i) => c - cross[i]) // half-periods in frames
      const mh = median(half)
      const rate = 1 / (2 * mh * hopSec)
      const cv = Math.sqrt(half.reduce((s, x) => s + (x - mh) ** 2, 0) / half.length) / mh
      // extent: mean peak amplitude between crossings
      const peaks: number[] = []
      for (let k = 1; k < cross.length; k++) {
        let mx = 0
        for (let i = cross[k - 1]; i < cross[k]; i++) mx = Math.max(mx, Math.abs(dev[i]))
        peaks.push(mx)
      }
      const ext = median(peaks)
      if (rate >= 4 && rate <= 8.5 && cv < 0.4 && ext >= 15) {
        rates.push(rate)
        extents.push(ext)
      }
    }
    stabilityCents = devs.length ? Math.round(median(devs) * 10) / 10 : null
    if (rates.length) {
      vibrato = { rateHz: Math.round(median(rates) * 10) / 10, extentCents: Math.round(median(extents)), notes: rates.length }
    }
  }

  // ---- in tune ----
  let inTunePct: number | null = null
  let inTuneRef: 'semitone' | 'target' = 'semitone'
  if (opts.kind !== 'speaking' && voicedVals.length >= 10) {
    const target = opts.targetNote ? noteNameToMidi(opts.targetNote) : null
    let good = 0
    for (const v of voicedVals) {
      let d: number
      if (target !== null) {
        d = ((((v - target) % 12) + 18) % 12) - 6 // octave tolerant
        d = Math.abs(d)
      } else d = Math.abs(v - Math.round(v))
      if (d <= 0.25) good++
    }
    inTunePct = Math.round((good / voicedVals.length) * 100)
    inTuneRef = target !== null ? 'target' : 'semitone'
  }

  // ---- loudness ----
  const envStep = Math.max(1, Math.round(1 / TRACK_HZ / hopSec))
  const hopRms: number[] = []
  for (let o = 0; o + hop <= samples.length; o += hop) {
    let s = 0
    for (let i = 0; i < hop; i++) s += samples[o + i] * samples[o + i]
    hopRms.push(Math.sqrt(s / hop))
  }
  const envelope: number[] = []
  for (let i = 0; i < hopRms.length; i += envStep) {
    let mx = 0
    for (let j = i; j < Math.min(hopRms.length, i + envStep); j++) mx = Math.max(mx, hopRms[j])
    envelope.push(mx)
  }
  const envMax = Math.max(1e-6, ...envelope)
  const activeRms = Array.from(rms).filter((r) => r >= gate)
  const aS = sortedCopy(activeRms)
  const loudness: LoudnessSummary = {
    envHz: 1 / (envStep * hopSec),
    envelope: envelope.map((e) => Math.round((e / envMax) * 1000) / 1000),
    meanDb: aS.length ? Math.round(db(aS.reduce((s, x) => s + x, 0) / aS.length)) : -90,
    peakDb: Math.round(db(peak)),
    dynamicRangeDb: aS.length > 5 ? Math.round(db(pct(aS, 0.95)) - db(pct(aS, 0.1))) : 0,
    clipping: clipEvents >= 3,
    clipEvents,
  }

  // ---- speech ----
  let speech: SpeechSummary | undefined
  if (opts.kind === 'speaking') {
    // pauses: inactive runs > 250 ms between first and last active frame
    const firstA = active.indexOf(true)
    const lastA = active.lastIndexOf(true)
    const pauseFrames = Math.round(0.25 / hopSec)
    const pauses: { s: number; e: number }[] = []
    if (firstA >= 0) {
      let i = firstA
      while (i <= lastA) {
        if (!active[i]) {
          let j = i
          while (j <= lastA && !active[j]) j++
          if (j - i > pauseFrames) pauses.push({ s: i, e: j })
          i = j
        } else i++
      }
    }
    const pauseTotal = pauses.reduce((s, p) => s + (p.e - p.s) * hopSec, 0)
    const speakSec = firstA >= 0 ? (lastA - firstA + 1) * hopSec - pauseTotal : 0

    // syllable nuclei: peaks in the smoothed hop-rate envelope inside voiced regions
    const env = hopRms
    const sm: number[] = env.map((_, i) => {
      let s = 0
      let n = 0
      for (let j = Math.max(0, i - 2); j <= Math.min(env.length - 1, i + 2); j++) { s += env[j]; n++ }
      return s / n
    })
    const actEnv = sm.filter((x) => x >= gate)
    const ref = pct(sortedCopy(actEnv), 0.9)
    let syl = 0
    let syllablesPerMin: number | null = null
    if (ref > 0 && speakSec >= 2) {
      const minDist = 8 // 80 ms
      let lastPeak = -minDist
      let lastVal = 0
      let valley = Infinity
      for (let i = 1; i < sm.length - 1; i++) {
        valley = Math.min(valley, sm[i])
        const isPeak = sm[i] > sm[i - 1] && sm[i] >= sm[i + 1] && sm[i] > ref * 0.25
        if (!isPeak) continue
        const vf = Math.min(nFrames - 1, Math.max(0, i - 5))
        let voicedNear = false
        for (let j = Math.max(0, vf - 3); j <= Math.min(nFrames - 1, vf + 8); j++) if (midi[j] !== null) voicedNear = true
        if (!voicedNear) continue
        const deepEnough = syl === 0 || valley < Math.min(lastVal, sm[i]) * 0.85
        if (i - lastPeak >= minDist && deepEnough) {
          syl++
          lastPeak = i
          lastVal = sm[i]
          valley = Infinity
        } else if (sm[i] > lastVal && i - lastPeak < minDist) {
          lastPeak = i
          lastVal = sm[i]
        }
      }
      syllablesPerMin = Math.round((syl / speakSec) * 60)
    }

    // pitch variation
    const sd = pitch
      ? Math.sqrt(voicedVals.reduce((s, v) => s + (v - pitch!.medianMidi) ** 2, 0) / voicedVals.length)
      : 0
    const variation: SpeechSummary['variation'] = sd < 2 ? 'monotone' : sd < 3 ? 'steady' : sd <= 6 ? 'expressive' : 'very-animated'

    // phrases and uptalk
    const bounds = [Math.max(0, firstA), ...pauses.flatMap((p) => [p.s, p.e]), lastA + 1]
    let phraseCount = 0
    let uptalkCount = 0
    for (let b = 0; b + 1 < bounds.length; b += 2) {
      const s = bounds[b]
      const e = bounds[b + 1]
      if (firstA < 0 || e <= s) continue
      const vs: { i: number; v: number }[] = []
      for (let i = s; i < e; i++) if (midi[i] !== null) vs.push({ i, v: midi[i] as number })
      if (vs.length < 0.8 / hopSec * 0.5) continue
      phraseCount++
      const endI = vs[vs.length - 1].i
      const w = Math.round(0.25 / hopSec)
      const last = vs.filter((x) => x.i > endI - w).map((x) => x.v)
      const prev = vs.filter((x) => x.i <= endI - w && x.i > endI - 2 * w).map((x) => x.v)
      if (last.length >= 5 && prev.length >= 5 && median(last) - median(prev) >= 1.2) uptalkCount++
    }
    speech = {
      pauseCount: pauses.length,
      meanPauseSec: pauses.length ? Math.round((pauseTotal / pauses.length) * 100) / 100 : 0,
      syllablesPerMin,
      pitchSdSemitones: Math.round(sd * 10) / 10,
      variation,
      phraseCount,
      uptalkCount,
    }
  }

  return {
    version: 1,
    durationSec,
    voicedPct: nFrames ? Math.round((voicedVals.length / nFrames) * 100) : 0,
    activePct: nFrames ? Math.round((activeCount / nFrames) * 100) : 0,
    pitch,
    stabilityCents,
    sustainedNotes: opts.kind === 'speaking' ? 0 : sustained.length,
    inTunePct,
    inTuneRef,
    vibrato,
    loudness,
    speech,
  }
}
