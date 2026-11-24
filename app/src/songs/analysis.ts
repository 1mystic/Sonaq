/** Main-thread API for Song Studio analysis. Heavy DSP runs in a Worker with a main-thread fallback. */
import { comfortableOf } from '@/engine'
import { getAudioContext, noteToMidi } from '@/audio'
import type { UserProfile } from '@/types'
import { computePeaks, contourFromFrames, estimateKey, estimateTempo, extractContour, rangeFit, toMono } from './dsp'
import type { RangeFit, ReferenceContour } from './types'

export { beatTimes, contourToNotes, notesToPhrases, contourFromFrames, rangeFit, midiName } from './dsp'

export interface DecodedSong {
  buffer: AudioBuffer
  mono: Float32Array
}

export async function decodeSongFile(file: Blob): Promise<DecodedSong> {
  // decode on the shared context so the buffer sample rate matches playback
  const ctx = getAudioContext()
  try {
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
    const chans: Float32Array[] = []
    for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c))
    return { buffer, mono: toMono(chans) }
  } catch {
    throw new Error('This file could not be decoded. Try mp3, m4a, wav or ogg.')
  }
}

export interface AnalysisResult {
  peaks: number[]
  bpm: number
  beatOffsetSec: number
  keyGuess: string
  tempoConfidence: number
  contour?: ReferenceContour
}

let reqId = 0
interface Pending { resolve: (v: any) => void; reject: (e: Error) => void; onProgress?: (f: number, stage?: string) => void }

function callWorker<T>(msg: Record<string, unknown>, transfer: Transferable[], onProgress?: Pending['onProgress']): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const w = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' })
    const id = ++reqId
    const p: Pending = { resolve, reject, onProgress }
    w.onmessage = (e: MessageEvent<{ id: number; progress?: number; stage?: string; result?: T; error?: string }>) => {
      const d = e.data
      if (d.id !== id) return
      if (d.progress !== undefined) p.onProgress?.(d.progress, d.stage)
      else if (d.result) { w.terminate(); resolve(d.result) }
      else { w.terminate(); reject(new Error(d.error ?? 'Analysis failed')) }
    }
    w.onerror = (ev) => { w.terminate(); reject(new Error(ev.message || 'Worker failed')) }
    w.postMessage({ id, ...msg }, transfer)
  })
}

/** Waveform, tempo, key and (optionally) an approximate melody. */
export async function analyzeSong(decoded: DecodedSong, opts: { melody?: boolean; onProgress?: (f: number, stage?: string) => void } = {}): Promise<AnalysisResult> {
  const sr = decoded.buffer.sampleRate
  const melody = opts.melody === false ? 'none' : 'mix'
  type R = { peaks: number[]; tempo: ReturnType<typeof estimateTempo>; key: ReturnType<typeof estimateKey>; contour?: ReferenceContour }
  let r: R
  try {
    if (typeof Worker === 'undefined') throw new Error('no worker')
    const copy = decoded.mono.slice()
    r = await callWorker<R>({ type: 'analyze', samples: copy, sr, melody }, [copy.buffer], opts.onProgress)
  } catch {
    opts.onProgress?.(0.1, 'Tempo')
    const tempo = estimateTempo(decoded.mono, sr)
    opts.onProgress?.(0.4, 'Key')
    const key = estimateKey(decoded.mono, sr)
    opts.onProgress?.(0.5, 'Melody')
    r = { peaks: computePeaks(decoded.mono), tempo, key, contour: melody === 'mix' ? extractContour(decoded.mono, sr, { mode: 'mix' }) : undefined }
    opts.onProgress?.(1)
  }
  const voiced = r.contour ? r.contour.track.filter((v) => v !== null).length / Math.max(1, r.contour.track.length) : 0
  return {
    peaks: r.peaks,
    bpm: r.tempo.bpm,
    beatOffsetSec: r.tempo.offsetSec,
    keyGuess: r.key.key,
    tempoConfidence: r.tempo.confidence,
    contour: r.contour && voiced > 0.04 ? r.contour : undefined,
  }
}

/** (a) Melody from a vocal stem or acapella file the user supplies. */
export async function contourFromStem(file: Blob, onProgress?: (f: number) => void): Promise<ReferenceContour> {
  const d = await decodeSongFile(file)
  const sr = d.buffer.sampleRate
  try {
    if (typeof Worker === 'undefined') throw new Error('no worker')
    const copy = d.mono.slice()
    const r = await callWorker<{ contour: ReferenceContour }>({ type: 'melody', samples: copy, sr, mode: 'stem' }, [copy.buffer], (f) => onProgress?.(f))
    return r.contour
  } catch {
    return extractContour(d.mono, sr, { mode: 'stem', onProgress })
  }
}

/** (c) Best-effort extraction from the full mix. */
export async function contourFromMix(mono: Float32Array, sr: number, onProgress?: (f: number) => void): Promise<ReferenceContour> {
  try {
    if (typeof Worker === 'undefined') throw new Error('no worker')
    const copy = mono.slice()
    const r = await callWorker<{ contour: ReferenceContour }>({ type: 'melody', samples: copy, sr, mode: 'mix' }, [copy.buffer], (f) => onProgress?.(f))
    return r.contour
  } catch {
    return extractContour(mono, sr, { mode: 'mix', onProgress })
  }
}

/** (b) Hum to build: frames captured while the song played, on the song timeline. */
export function contourFromHum(frames: { songSec: number; midi: number | null }[], durationSec: number, base?: ReferenceContour): ReferenceContour {
  return contourFromFrames(frames, durationSec, base)
}

/** Range check against the user's comfortable range. */
export function checkRange(contour: ReferenceContour | undefined, profile: UserProfile): RangeFit | null {
  if (!contour) return null
  const c = comfortableOf(profile)
  return rangeFit(contour.track, noteToMidi(c.low), noteToMidi(c.high))
}
