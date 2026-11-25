import { CARD_H, CARD_W, buildEnvelope, drawFrame, pickWindow, shareSlug, type ShareCardData } from './cardRender'

export interface PreparedShare {
  data: ShareCardData
  startSec: number
  durationSec: number
}

function channelsOf(b: AudioBuffer): Float32Array[] {
  const out: Float32Array[] = []
  for (let i = 0; i < b.numberOfChannels; i++) out.push(b.getChannelData(i))
  return out
}

/** Choose the clip window (loudest region unless startSec is given) and attach its envelope. */
export function prepareShare(data: ShareCardData, audio: AudioBuffer, maxSec = 30, startSec?: number): PreparedShare {
  const durationSec = Math.min(maxSec, audio.duration)
  const ch = channelsOf(audio)
  const start = Math.max(0, Math.min(audio.duration - durationSec, startSec ?? pickWindow(ch, audio.sampleRate, durationSec)))
  const envelope = buildEnvelope(ch, audio.sampleRate, start, durationSec)
  return { data: { ...data, envelope, windowStartSec: start, sourceDurSec: audio.duration }, startSec: start, durationSec }
}

export function videoSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function'
}

const MIME_PREFS = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
export function pickMime(): string | null {
  if (!videoSupported()) return null
  return MIME_PREFS.find((m) => MediaRecorder.isTypeSupported(m)) ?? null
}
export const extFor = (mime: string) => (mime.startsWith('video/mp4') ? 'mp4' : 'webm')

export function shareFileName(data: ShareCardData, ext: string): string {
  return `sonaq-${shareSlug(data.title)}-${data.kind === 'cover' ? 'cover' : 'take'}.${ext}`
}

export interface MakeVideoOpts {
  data: ShareCardData
  audio: AudioBuffer
  maxSec?: number
  startSec?: number
  onProgress?: (fraction: number) => void
}

/** Real-time render of the animated card with the audio slice. Resolves with an mp4 or webm blob. */
export async function makeShareVideo({ data, audio, maxSec = 30, startSec, onProgress }: MakeVideoOpts): Promise<Blob> {
  const mime = pickMime()
  if (!mime) throw new Error('unsupported')
  const prep = prepareShare(data, audio, maxSec, startSec)
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  try { await document.fonts?.load('800 80px "Plus Jakarta Sans"') } catch { /* fallback font */ }
  drawFrame(ctx, prep.data, 0, prep.durationSec)

  const actx = new AudioContext()
  try {
    await actx.resume()
    const dest = actx.createMediaStreamDestination()
    const src = actx.createBufferSource()
    src.buffer = audio
    const fade = actx.createGain()
    src.connect(fade).connect(dest) // not connected to speakers
    const stream = canvas.captureStream(30)
    dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr))
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 160_000 })
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
    const done = new Promise<Blob>((resolve, reject) => {
      rec.onstop = () => resolve(new Blob(chunks, { type: mime.split(';')[0] }))
      rec.onerror = () => reject(new Error('recorder'))
    })
    const dur = prep.durationSec
    const now = actx.currentTime + 0.1
    fade.gain.setValueAtTime(0, now)
    fade.gain.linearRampToValueAtTime(1, now + 0.25)
    fade.gain.setValueAtTime(1, now + dur - 0.5)
    fade.gain.linearRampToValueAtTime(0, now + dur)
    src.start(now, prep.startSec, dur)
    rec.start(250)
    const t0 = performance.now()
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000
        drawFrame(ctx, prep.data, Math.min(t, dur), dur)
        onProgress?.(Math.min(1, t / dur))
        if (t >= dur) resolve()
        else if (document.hidden) setTimeout(tick, 33)
        else requestAnimationFrame(tick)
      }
      tick()
    })
    drawFrame(ctx, prep.data, dur, dur)
    await new Promise((r) => setTimeout(r, 150))
    if (rec.state !== 'inactive') rec.stop()
    stream.getTracks().forEach((tr) => tr.stop())
    const blob = await done
    if (!blob.size) throw new Error('empty')
    return blob
  } finally {
    void actx.close().catch(() => undefined)
  }
}

/** Single PNG frame, for browsers without MediaRecorder video or when there is no audio. */
export async function makeShareImage(data: ShareCardData, atFraction = 0.6): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  try { await document.fonts?.load('800 80px "Plus Jakarta Sans"') } catch { /* fallback font */ }
  const dur = 10
  drawFrame(ctx, data, dur * atFraction, dur)
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'))
}
