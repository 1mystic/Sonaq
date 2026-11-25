import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Download, Film, Image as ImageIcon, Share2, Sparkles } from 'lucide-react'
import { shareOrDownload } from '@/cover'
import { Button, ProgressBar, SegmentedControl, Sheet, useToast } from '@/ui'
import { CARD_H, CARD_W, drawFrame, type ShareCardData } from './cardRender'
import { extFor, makeShareImage, makeShareVideo, pickMime, prepareShare, shareFileName, videoSupported } from './video'

export interface ShareSheetProps {
  open: boolean
  onClose: () => void
  data: ShareCardData | null
  /** Lazily supplies the audio for the clip (decoded saved cover, render mix, take). Omit or return null for image only. */
  getAudio?: () => Promise<AudioBuffer | null>
}

type Mode = 'clip' | 'image'
type Len = '15' | '30'

export function ShareSheet({ open, onClose, data, getAudio }: ShareSheetProps) {
  const { toast } = useToast()
  const [audio, setAudio] = useState<AudioBuffer | null>(null)
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<Mode>('clip')
  const [len, setLen] = useState<Len>('15')
  const [prog, setProg] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string; url: string } | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const getAudioRef = useRef(getAudio)
  getAudioRef.current = getAudio

  const clipOk = videoSupported() && !!pickMime() && !!audio

  // load audio when opened
  useEffect(() => {
    if (!open) return
    let dead = false
    setError(null)
    setResult(null)
    setAudio(null)
    if (!getAudioRef.current) { setMode('image'); return }
    setLoading(true)
    getAudioRef.current()
      .then((a) => { if (!dead) { setAudio(a); if (!a) setMode('image') } })
      .catch(() => { if (!dead) { setMode('image'); setError('Could not read the audio, so the image card is still available.') } })
      .finally(() => { if (!dead) setLoading(false) })
    return () => { dead = true }
  }, [open])

  useEffect(() => { if (open && audio && !clipOk) setMode('image') }, [open, audio, clipOk])

  // drop stale result when options change
  useEffect(() => { setResult((r) => { if (r) URL.revokeObjectURL(r.url); return null }) }, [mode, len, data])
  useEffect(() => () => { setResult((r) => { if (r) URL.revokeObjectURL(r.url); return null }) }, [])

  const prepared = useMemo(() => {
    if (!data) return null
    if (audio) { try { return prepareShare(data, audio, Number(len)) } catch { /* fall through */ } }
    return { data, startSec: 0, durationSec: 12 }
  }, [data, audio, len])

  // live preview
  useEffect(() => {
    if (!open || !prepared) return
    const c = canvasRef.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    let raf = 0
    const t0 = performance.now()
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const loop = () => {
      const t = reduce ? prepared.durationSec * 0.6 : ((performance.now() - t0) / 1000) % prepared.durationSec
      // The card is drawn in full 1080x1920 coordinates; scale it to the preview canvas size.
      ctx.setTransform(c.width / CARD_W, 0, 0, c.height / CARD_H, 0, 0)
      drawFrame(ctx, prepared.data, t, prepared.durationSec)
      if (!reduce) raf = requestAnimationFrame(loop)
    }
    const start = () => { loop() }
    void document.fonts?.load('800 80px "Plus Jakarta Sans"').then(start, start)
    return () => cancelAnimationFrame(raf)
  }, [open, prepared])

  const create = async () => {
    if (!data) return
    setBusy(true)
    setError(null)
    setProg(0)
    try {
      let blob: Blob
      let ext: string
      if (mode === 'clip' && audio) {
        blob = await makeShareVideo({ data, audio, maxSec: Number(len), onProgress: setProg })
        ext = extFor(blob.type || pickMime() || 'video/webm')
      } else {
        blob = await makeShareImage(data)
        ext = 'png'
      }
      const name = shareFileName(data, ext)
      setResult((r) => { if (r) URL.revokeObjectURL(r.url); return { blob, name, url: URL.createObjectURL(blob) } })
    } catch {
      setError(mode === 'clip'
        ? 'Your browser could not make the clip. Try the image card instead.'
        : 'Could not create the image. Please try again.')
    } finally { setBusy(false) }
  }

  const share = async () => {
    if (!result) return
    try { await shareOrDownload(result.blob, result.name) } catch { toast('Could not share. Try Save instead.', 'warn') }
  }
  const save = () => {
    if (!result) return
    const a = document.createElement('a')
    a.href = result.url
    a.download = result.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    toast('Saved to your downloads', 'ok')
  }

  const close = () => { if (!busy) onClose() }

  return (
    <Sheet open={open} onClose={close} title="Share card" className="max-h-[94dvh] max-w-[640px] sm:mb-4 sm:rounded-2xl">
      <p className="-mt-2 mb-4 flex items-center gap-2 text-meta text-fg-2">
        <Sparkles className="size-4 text-flare" aria-hidden />
        Made on your device. Post it to Reels, Shorts or WhatsApp status.
      </p>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,240px)_1fr]">
        <div className="mx-auto w-full max-w-[240px]">
          <canvas
            ref={canvasRef}
            width={CARD_W / 2}
            height={CARD_H / 2}
            role="img"
            aria-label="Live preview of your share card"
            className="shadow-e3 aspect-[9/16] w-full rounded-2xl bg-[#0C0D11]"
            style={{ aspectRatio: '9 / 16' }}
          />
        </div>
        <div className="min-w-0 space-y-4">
          {loading && <p className="text-meta text-fg-3" aria-live="polite">Reading the audio...</p>}
          <div>
            <p className="mb-1.5 text-meta font-semibold">Format</p>
            <SegmentedControl<Mode>
              aria-label="Share format"
              value={mode}
              onChange={setMode}
              options={[
                ...(clipOk ? [{ value: 'clip' as const, label: 'Clip' }] : []),
                { value: 'image', label: 'Image' },
              ]}
            />
            <p className="mt-1.5 flex items-center gap-1.5 text-micro text-fg-3">
              {mode === 'clip' ? <Film className="size-3.5" aria-hidden /> : <ImageIcon className="size-3.5" aria-hidden />}
              {mode === 'clip' ? 'Animated vertical video with your audio.' : 'A still 1080 x 1920 card.'}
              {!clipOk && !loading && !!getAudio && ' Clips are not supported in this browser.'}
            </p>
          </div>
          {mode === 'clip' && clipOk && (
            <div>
              <p className="mb-1.5 text-meta font-semibold">Length</p>
              <SegmentedControl<Len> aria-label="Clip length" value={len} onChange={setLen} options={[{ value: '15', label: '15 s' }, { value: '30', label: '30 s' }]} />
              <p className="mt-1.5 text-micro text-fg-3">We pick the loudest part of your take.</p>
            </div>
          )}

          {error && <p role="alert" className="flex items-start gap-2 text-meta text-off"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</p>}

          {busy && (
            <div aria-live="polite">
              <div className="mb-1.5 flex justify-between text-meta text-fg-2">
                <span>{mode === 'clip' ? 'Recording your clip (keep this tab open)' : 'Drawing'}</span>
                {mode === 'clip' && <span className="font-mono tabular-nums">{Math.round(prog * 100)}%</span>}
              </div>
              <ProgressBar value={Math.max(0.03, prog)} label="Creating share card" />
            </div>
          )}

          {!result ? (
            <Button icon={<Sparkles />} loading={busy} disabled={!data || loading} onClick={() => void create()}>
              {mode === 'clip' ? 'Create clip' : 'Create image'}
            </Button>
          ) : (
            <div className="space-y-3">
              {result.blob.type.startsWith('video') ? (
                <video src={result.url} controls playsInline className="max-h-72 rounded-xl" aria-label="Your clip" />
              ) : (
                <img src={result.url} alt="Your share card" className="max-h-72 rounded-xl" />
              )}
              <div className="flex flex-wrap gap-2">
                <Button icon={<Share2 />} onClick={() => void share()}>Share</Button>
                <Button variant="surface" icon={<Download />} onClick={save}>Save</Button>
              </div>
              <p className="text-micro text-fg-3">{result.name}</p>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  )
}
