import { openMic } from './pitch'

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m))
}

/** Record the mic. `stop()` resolves to the recorded Blob and releases the mic. */
export async function startRecording(): Promise<{ stop(): Promise<Blob> }> {
  if (typeof MediaRecorder === 'undefined') throw new Error('Recording is not supported in this browser.')
  const stream = await openMic()
  const mimeType = pickMimeType()
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  rec.start(250)
  let result: Promise<Blob> | null = null
  return {
    stop() {
      result ??= new Promise<Blob>((resolve) => {
        rec.onstop = () => {
          stream.getTracks().forEach((t) => t.stop())
          resolve(new Blob(chunks, { type: rec.mimeType || mimeType || 'audio/webm' }))
        }
        if (rec.state !== 'inactive') rec.stop()
        else rec.onstop?.(new Event('stop'))
      })
      return result
    },
  }
}

/** Object URL for playback; call URL.revokeObjectURL when done. */
export function blobToUrl(b: Blob): string {
  return URL.createObjectURL(b)
}
