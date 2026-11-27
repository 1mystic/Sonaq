/** Cover render pipeline: decode take, tune, harmonise, mix with the backing, master. Browser only. */
import type { Song } from '@/songs/types'
import { toMono } from '@/songs/dsp'
import { StretchEngine } from '@/songs/stretch'
import { autoAlignInfo } from './align'
import { cancelBackingAsync, measureBleed } from './aec'
import { assessTake, deEss, gentleCompress } from './quality'
import { psolaShiftAsync, trackPitchAsync, type PitchTrack } from './psola'
import { harmonyTargets, inTunePct, parseKey, ratiosFromTargets, transposeKey, tuneCurve } from './tune'
import type { CoverRender, CoverSettings, CoverTake, ProgressFn, TakeAnalysis } from './types'

const SR = 44100
const HZ = 100

/** Cached per take blob: decoded mono audio and its pitch track. */
export interface TakePitchCache extends PitchTrack {
  /** The voice used for tracking and PSOLA (bleed removed when the canceller ran). */
  mono: Float32Array
  /** The decoded recording as captured. */
  raw?: Float32Array
  bleedMode?: CoverSettings['bleedCancel']
  bleedDb?: number
  bleedRan?: boolean
}

/** Bleed above this (dB relative to the take) triggers cancellation in auto mode. */
const BLEED_AUTO_DB = -21
const cache = new WeakMap<Blob, TakePitchCache>()

/* ---------------- worker bridge (with main thread fallback) ---------------- */
let worker: Worker | null = null
let workerDead = false
let nextId = 1

function callWorker<T>(msg: Record<string, unknown>, transfer: Transferable[], onProgress?: (f: number) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (!worker) worker = new Worker(new URL('./cover.worker.ts', import.meta.url), { type: 'module' })
    const w = worker
    const id = nextId++
    const done = () => { w.removeEventListener('message', onMsg); w.removeEventListener('error', onErr) }
    const onMsg = (e: MessageEvent) => {
      const d = e.data
      if (d.id !== id) return
      if (d.error) { done(); reject(new Error(d.error)) }
      else if (d.result !== undefined) { done(); resolve(d.result as T) }
      else onProgress?.(d.progress)
    }
    const onErr = (ev: ErrorEvent) => { done(); workerDead = true; worker?.terminate(); worker = null; reject(new Error(ev.message || 'Worker failed')) }
    w.addEventListener('message', onMsg)
    w.addEventListener('error', onErr)
    w.postMessage({ id, ...msg }, transfer)
  })
}

async function track(x: Float32Array, onProgress?: (f: number) => void): Promise<PitchTrack> {
  if (typeof Worker !== 'undefined' && !workerDead) {
    try {
      const c = x.slice()
      return await callWorker<PitchTrack>({ type: 'track', x: c, sr: SR, hz: HZ }, [c.buffer], onProgress)
    } catch { /* fall through */ }
  }
  return trackPitchAsync(x, SR, HZ, onProgress)
}

async function shift(x: Float32Array, midi: (number | null)[], ratios: Float32Array, onProgress?: (f: number) => void): Promise<Float32Array> {
  if (typeof Worker !== 'undefined' && !workerDead) {
    try {
      const c = x.slice()
      const r = ratios.slice()
      return await callWorker<Float32Array>({ type: 'shift', x: c, sr: SR, midi, hz: HZ, ratios: r }, [c.buffer, r.buffer], onProgress)
    } catch { /* fall through */ }
  }
  return psolaShiftAsync(x, SR, midi, HZ, ratios, onProgress)
}

/* ---------------- helpers ---------------- */
async function decodeTake(blob: Blob): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, 1, SR)
  let buf: AudioBuffer
  try {
    buf = await ctx.decodeAudioData(await blob.arrayBuffer())
  } catch {
    throw new Error('The recording could not be decoded.')
  }
  const chans: Float32Array[] = []
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c))
  const mono = toMono(chans)
  if (buf.sampleRate === SR) return mono
  // defensive linear resample
  const ratio = buf.sampleRate / SR
  const out = new Float32Array(Math.floor(mono.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const p = i * ratio
    const a = Math.floor(p)
    out[i] = mono[a] + ((mono[Math.min(mono.length - 1, a + 1)] - mono[a]) * (p - a))
  }
  return out
}

/** Backing segment [t0, t1] seconds as channel arrays at the song sample rate, transposed when asked. */
function backingSegment(buf: AudioBuffer, t0: number, t1: number, semis: number, onProgress?: (f: number) => void): Float32Array[] {
  const sr = buf.sampleRate
  const a = Math.max(0, Math.floor(t0 * sr))
  const n = Math.max(1, Math.floor((t1 - t0) * sr))
  const chans: Float32Array[] = []
  for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) chans.push(buf.getChannelData(c))
  if (!semis) {
    return chans.map((ch) => {
      const o = new Float32Array(n)
      o.set(ch.subarray(a, Math.min(ch.length, a + n)))
      return o
    })
  }
  // Transposition uses the same engine as playback (rate 1, pitch shifted), rendered offline.
  const eng = new StretchEngine(chans, sr)
  eng.setPitchSemis(semis)
  eng.seek(a / sr)
  const outs = chans.map(() => new Float32Array(n))
  const B = 4096
  const tmp = chans.map(() => new Float32Array(B))
  for (let p = 0; p < n; p += B) {
    const m = Math.min(B, n - p)
    eng.process(tmp, m)
    for (let c = 0; c < outs.length; c++) outs[c].set(tmp[c].subarray(0, m), p)
    onProgress?.(p / n)
  }
  return outs
}

/** Cancel the centre (lead vocal) but keep the low end (bass and kick) from the mid signal. */
function reduceVocal(ch: Float32Array[], sr: number): Float32Array[] {
  if (ch.length < 2) return ch
  const [L, R] = ch
  const a = 1 - Math.exp((-2 * Math.PI * 150) / sr)
  const oL = new Float32Array(L.length)
  const oR = new Float32Array(L.length)
  let l1 = 0
  let l2 = 0
  for (let i = 0; i < L.length; i++) {
    const mid = (L[i] + R[i]) * 0.5
    const side = (L[i] - R[i]) * 0.5
    l1 += a * (mid - l1)
    l2 += a * (l1 - l2)
    oL[i] = side + l2
    oR[i] = -side + l2
  }
  return [oL, oR]
}

function reverbIR(ctx: BaseAudioContext, seconds = 2.2): AudioBuffer {
  const n = Math.floor(seconds * SR)
  const ir = ctx.createBuffer(2, n, SR)
  let seed = 12345
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1
  const pre = Math.floor(0.015 * SR)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    let lp = 0
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / SR
      lp += 0.5 * (rnd() - lp)
      d[i] = lp * Math.exp((-6.9 * t) / seconds) * 1.6
    }
  }
  return ir
}

const monoBuffer = (ctx: BaseAudioContext, data: Float32Array) => {
  const b = ctx.createBuffer(1, data.length, SR)
  b.getChannelData(0).set(data)
  return b
}


/** The played backing (mono, SR) on the take's timeline: the song from recStartSec for `len` samples. */
function backingReference(songBuffer: AudioBuffer, recStartSec: number, len: number, semis: number): Float32Array | null {
  const dur = len / SR
  const t0 = Math.max(0, recStartSec)
  const t1 = Math.min(songBuffer.duration, recStartSec + dur)
  if (t1 - t0 < 1) return null
  const mono = toMono(backingSegment(songBuffer, t0, t1, semis))
  const sr = songBuffer.sampleRate
  const pad = Math.round(Math.max(0, -recStartSec) * SR)
  const outLen = Math.min(len, pad + Math.floor(mono.length * (SR / sr)))
  const out = new Float32Array(len)
  const ratio = sr / SR
  for (let i = pad; i < outLen; i++) {
    const p = (i - pad) * ratio
    const a = Math.floor(p)
    out[i] = mono[a] + ((mono[Math.min(mono.length - 1, a + 1)] - mono[a]) * (p - a))
  }
  return out
}

/** Frames that are quiet and sit on the backing's melody are bleed, not voice: unvoice them. */
function gateBleedFrames(midi: (number | null)[], rms: number[], ref: Song['referenceContour'], recStartSec: number, semis: number): (number | null)[] {
  const voiced = rms.filter((_, i) => midi[i] !== null).sort((a, b) => a - b)
  if (!voiced.length) return midi
  const loud = voiced[Math.floor(voiced.length * 0.8)]
  const out = midi.slice()
  for (let i = 0; i < midi.length; i++) {
    const m = midi[i]
    if (m === null || rms[i] >= loud * 0.1) continue
    if (!ref || !ref.track.length) { out[i] = null; continue }
    const t = recStartSec + i / HZ
    let hit = false
    for (let d = -10; d <= 10 && !hit; d += 5) {
      const fi = Math.round((t + d / 100) * ref.hz)
      const r = fi >= 0 && fi < ref.track.length ? ref.track[fi] : null
      if (r !== null && r !== undefined && Math.abs(m - (r + semis)) < 0.7) hit = true
    }
    if (hit) out[i] = null
  }
  return out
}

async function buildTake(take: CoverTake, song: Song, songBuffer: AudioBuffer, mode: CoverSettings['bleedCancel'], P: (f: number, s: string) => void, prevRaw?: Float32Array): Promise<TakePitchCache> {
  const raw = prevRaw ?? (await decodeTake(take.blob))
  let mono = raw
  let bleedDb = -40
  let ran = false
  P(0.03, 'Checking for song in your mic')
  const ref = backingReference(songBuffer, take.recStartSec, raw.length, song.transposeSemis)
  if (ref) {
    const m = measureBleed(raw, ref, SR)
    bleedDb = m.bleedDb
    if (mode === 'on' || (mode === 'auto' && bleedDb > BLEED_AUTO_DB)) {
      const r = await cancelBackingAsync(raw, ref, SR, {}, (f) => P(0.05 + f * 0.15, 'Removing the song from your take'))
      mono = r.voice
      bleedDb = Math.max(bleedDb, r.bleedDb)
      ran = true
    }
  }
  P(0.2, 'Finding your pitch')
  const pt = await track(mono, (f) => P(0.2 + f * 0.1, 'Finding your pitch'))
  const midi = ran ? gateBleedFrames(pt.midi, pt.rms, song.referenceContour, take.recStartSec, song.transposeSemis) : pt.midi
  return { mono, raw, midi, periods: pt.periods, rms: pt.rms, bleedMode: mode, bleedDb, bleedRan: ran }
}

export async function renderCover(
  take: CoverTake,
  song: Song,
  songBuffer: AudioBuffer,
  settings: CoverSettings,
  onProgress?: ProgressFn,
  prev?: TakePitchCache,
): Promise<CoverRender> {
  const P = (f: number, s: string) => onProgress?.(Math.min(1, Math.max(0, f)), s)
  P(0, 'Reading your take')
  const mode = settings.bleedCancel ?? 'auto'
  let tc = prev ?? cache.get(take.blob)
  if (!tc || tc.bleedMode !== mode) {
    tc = await buildTake(take, song, songBuffer, mode, P, tc?.raw)
    cache.set(take.blob, tc)
  }
  const { mono, midi } = tc

  P(0.3, 'Aligning with the song')
  const al = autoAlignInfo(midi, HZ, take.recStartSec, song.referenceContour, song.transposeSemis)
  const alignMs = al.ms
  const songStartSec = take.recStartSec + (alignMs + settings.nudgeMs) / 1000

  P(0.33, 'Tuning')
  let tuned = tuneCurve(midi, HZ, songStartSec, settings, song.referenceContour, song.transposeSemis, song.keyGuess, tc.rms)
  const quality = assessTake(midi, tc.rms, tuned.notes, HZ, songStartSec, song.referenceContour, song.transposeSemis, al)
  if ((quality.level === 'very-low' || quality.sync === 'off') && settings.strength > 0.5) {
    // too little signal or no timing to trust: cap the correction so it cannot create artefacts
    quality.limited = true
    tuned = tuneCurve(midi, HZ, songStartSec, { ...settings, strength: 0.5 }, song.referenceContour, song.transposeSemis, song.keyGuess, tc.rms)
  }
  const { notes, final } = tuned
  const fx = (x: Float32Array) => (settings.polish ? gentleCompress(deEss(x, SR), SR) : x)
  const lead = fx(await shift(mono, midi, ratiosFromTargets(midi, final), (f) => P(0.33 + f * 0.22, 'Retuning your voice')))

  const key = transposeKey(parseKey(song.keyGuess), song.transposeSemis)
  const harm: { buf: Float32Array; v: CoverSettings['harmonies'][number] }[] = []
  for (let i = 0; i < settings.harmonies.length; i++) {
    const v = settings.harmonies[i]
    const ht = harmonyTargets(final, v.steps, key)
    const buf = fx(await shift(mono, midi, ratiosFromTargets(midi, ht, 12), (f) => P(0.55 + ((i + f) / settings.harmonies.length) * 0.15, 'Building harmonies')))
    harm.push({ buf, v })
  }

  P(0.7, 'Preparing the backing track')
  const dur = songBuffer.duration
  const tStart = Math.max(0, Math.min(take.from - 0.5, songStartSec))
  const tEnd = Math.max(tStart + 1, take.to + 1)
  const total = Math.ceil((tEnd - tStart) * SR) + Math.floor(0.6 * SR)
  let back = backingSegment(songBuffer, tStart, Math.min(tEnd, dur), song.transposeSemis, (f) => P(0.7 + f * 0.1, 'Preparing the backing track'))
  if (settings.vocalReduction) back = reduceVocal(back, songBuffer.sampleRate)
  await new Promise<void>((r) => setTimeout(r, 0))

  P(0.8, 'Mixing')
  const ctx = new OfflineAudioContext(2, total, SR)
  const master = ctx.createGain()
  let tail: AudioNode = master
  if (settings.polish) {
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -20
    comp.knee.value = 18
    comp.ratio.value = 3
    comp.attack.value = 0.01
    comp.release.value = 0.2
    const lim = ctx.createDynamicsCompressor()
    lim.threshold.value = -2
    lim.knee.value = 0
    lim.ratio.value = 20
    lim.attack.value = 0.002
    lim.release.value = 0.08
    master.connect(comp)
    comp.connect(lim)
    tail = lim
  }
  tail.connect(ctx.destination)

  const bb = ctx.createBuffer(back.length, back[0].length, songBuffer.sampleRate)
  back.forEach((c, i) => bb.getChannelData(i).set(c))
  const bs = ctx.createBufferSource()
  bs.buffer = bb
  const bg = ctx.createGain()
  bg.gain.value = settings.backingGain
  bs.connect(bg)
  bg.connect(master)
  bs.start(0)

  const vocalBus = ctx.createGain()
  vocalBus.connect(master)
  if (settings.reverb > 0) {
    const conv = ctx.createConvolver()
    conv.buffer = reverbIR(ctx)
    const rg = ctx.createGain()
    rg.gain.value = settings.reverb * 0.55
    vocalBus.connect(conv)
    conv.connect(rg)
    rg.connect(master)
  }
  const voiceAt = Math.max(0, songStartSec - tStart)
  const addVoice = (data: Float32Array, gain: number, pan: number, delaySec: number) => {
    const s = ctx.createBufferSource()
    s.buffer = monoBuffer(ctx, data)
    const g = ctx.createGain()
    g.gain.value = gain
    const p = ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    s.connect(g)
    g.connect(p)
    p.connect(vocalBus)
    s.start(voiceAt + delaySec)
  }
  addVoice(lead, settings.vocalGain, 0, 0)
  harm.forEach((h, i) => addVoice(h.buf, settings.vocalGain * h.v.gain, h.v.pan, 0.012 + 0.009 * i))

  const mix = await ctx.startRendering()
  P(0.95, 'Finishing')
  let peak = 0
  for (let c = 0; c < mix.numberOfChannels; c++) {
    const d = mix.getChannelData(c)
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v }
  }
  if (peak > 1e-4) {
    const g = Math.min(4, Math.pow(10, -1 / 20) / peak)
    for (let c = 0; c < mix.numberOfChannels; c++) {
      const d = mix.getChannelData(c)
      for (let i = 0; i < d.length; i++) d[i] *= g
    }
  }

  const analysis: TakeAnalysis = {
    hz: HZ,
    midi,
    target: notes,
    corrected: final,
    songStartSec,
    alignMs,
    inTuneBefore: inTunePct(midi, notes),
    inTuneAfter: inTunePct(final, notes),
    bleedDb: tc.bleedDb,
    bleedDetected: (tc.bleedDb ?? -40) > BLEED_AUTO_DB,
    bleedCancelled: !!tc.bleedRan,
    quality,
  }
  P(1, 'Done')
  return { mix, lead, sampleRate: SR, analysis }
}
