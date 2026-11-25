import type { CoverRender, ExportFormat, ProgressFn } from './types'

type BufLike = Pick<AudioBuffer, 'numberOfChannels' | 'length' | 'sampleRate' | 'getChannelData'>

const clip16 = (v: number) => {
  const s = Math.max(-1, Math.min(1, v))
  return s < 0 ? Math.round(s * 32768) : Math.round(s * 32767)
}

/** 16-bit PCM WAV (mono or stereo). */
export function encodeWav(buf: BufLike): Blob {
  const ch = Math.min(2, buf.numberOfChannels)
  const n = buf.length
  const data = n * ch * 2
  const ab = new ArrayBuffer(44 + data)
  const dv = new DataView(ab)
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)) }
  str(0, 'RIFF'); dv.setUint32(4, 36 + data, true); str(8, 'WAVE'); str(12, 'fmt ')
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true)
  dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * ch * 2, true)
  dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, data, true)
  const chans = Array.from({ length: ch }, (_, c) => buf.getChannelData(c))
  let o = 44
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { dv.setInt16(o, clip16(chans[c][i]), true); o += 2 }
  return new Blob([ab], { type: 'audio/wav' })
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0))

export async function encodeMp3(buf: BufLike, kbps = 192, onProgress?: (f: number) => void): Promise<Blob> {
  const { Mp3Encoder } = await import('@breezystack/lamejs')
  const ch = Math.min(2, buf.numberOfChannels)
  const enc = new Mp3Encoder(ch, buf.sampleRate, kbps)
  const L = buf.getChannelData(0)
  const R = ch > 1 ? buf.getChannelData(1) : undefined
  const CH = 1152 * 20
  const parts: Uint8Array<ArrayBuffer>[] = []
  const keep = (u: Uint8Array) => { if (u.length) parts.push(new Uint8Array(u)) }
  for (let s = 0; s < buf.length; s += CH) {
    const e = Math.min(buf.length, s + CH)
    const l = new Int16Array(e - s)
    for (let i = s; i < e; i++) l[i - s] = clip16(L[i])
    if (R) {
      const r = new Int16Array(e - s)
      for (let i = s; i < e; i++) r[i - s] = clip16(R[i])
      keep(enc.encodeBuffer(l, r))
    } else keep(enc.encodeBuffer(l))
    onProgress?.(e / buf.length)
    await tick()
  }
  keep(enc.flush())
  return new Blob(parts, { type: 'audio/mpeg' })
}

export async function exportCover(render: CoverRender, format: ExportFormat, onProgress?: ProgressFn): Promise<Blob> {
  if (format === 'wav') {
    onProgress?.(0.5, 'Writing WAV')
    const b = encodeWav(render.mix)
    onProgress?.(1, 'Done')
    return b
  }
  return encodeMp3(render.mix, 192, (f) => onProgress?.(f, 'Encoding MP3'))
}

/** Share sheet when files are shareable (Android WebView), else a normal download. */
export async function shareOrDownload(blob: Blob, filename: string): Promise<void> {
  try {
    const file = new File([blob], filename, { type: blob.type })
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
    if (nav.canShare?.({ files: [file] }) && nav.share) {
      await nav.share({ files: [file], title: filename })
      return
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
