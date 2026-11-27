import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Download, Headphones, Pause, Play, Save, Share2, Wand2 } from 'lucide-react'
import { getAudioContext } from '@/audio'
import {
  COVER_PRESETS,
  DEFAULT_COVER_SETTINGS,
  exportCover,
  newCoverId,
  renderCover,
  saveCover,
  shareOrDownload,
  type CoverRender,
  type CoverSettings,
  type CoverTake,
  type TuneTarget,
} from '@/cover'
import type { Song } from '@/songs/types'
import { Button, Chip, ProgressBar, SegmentedControl, Sheet, cn, useToast } from '@/ui'
import { ShareSheet, coverCardData } from '@/share'
import { CoverCurves } from './CoverCurves'
import { KaraokeLines, useLyricLines } from './KaraokeLines'
import { slugify } from './CoverList'

const LS_KEY = 'sonaq-cover-settings'
const CHOIR = COVER_PRESETS.find((p) => p.id === 'choir')?.patch.harmonies ?? []
const slider = 'h-11 w-full accent-[var(--color-flare)]'

function loadSettings(): CoverSettings {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) return { ...DEFAULT_COVER_SETTINGS, ...(JSON.parse(raw) as Partial<CoverSettings>) }
  } catch { /* ignore */ }
  return { ...DEFAULT_COVER_SETTINGS }
}

export interface CoverStudioProps {
  open: boolean
  onClose: () => void
  take: CoverTake | null
  song: Song
  songBuffer: AudioBuffer | null
  onSaved?: () => void
  /** Close the studio and start a new recording. */
  onRetake?: () => void
}

function Slide({ id, label, hint, value, min, max, step, onChange, fmt, ends }: {
  id: string; label: string; hint?: string; value: number; min: number; max: number; step: number
  onChange: (v: number) => void; fmt: (v: number) => string; ends?: [string, string]
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-meta font-semibold">{label}</label>
        <span className="font-mono text-micro text-fg-2 tabular-nums">{hint ? `${hint} ` : ''}{fmt(value)}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className={slider} aria-valuetext={fmt(value)} />
      {ends && <div className="-mt-1 flex justify-between text-micro text-fg-3" aria-hidden><span>{ends[0]}</span><span>{ends[1]}</span></div>}
    </div>
  )
}

function SectionHead({ n }: { n: string }) {
  return <h3 className="mb-2 mt-6 text-micro font-semibold uppercase tracking-wider text-fg-3">{n}</h3>
}

function Toggle({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="surface-2 interactive flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2">
      <span className="min-w-0">
        <span className="block text-meta font-semibold">{label}</span>
        {hint && <span className="block text-micro text-fg-3">{hint}</span>}
      </span>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-[var(--color-flare)]" />
    </label>
  )
}

export function CoverStudio({ open, onClose, take, song, songBuffer, onSaved, onRetake }: CoverStudioProps) {
  const { toast } = useToast()
  const [settings, setSettings] = useState<CoverSettings>(loadSettings)
  const [render, setRender] = useState<CoverRender | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [prog, setProg] = useState({ f: 0, stage: 'Starting' })
  const [error, setError] = useState<string | null>(null)
  const [ab, setAb] = useState<'tuned' | 'original'>('tuned')
  const [playing, setPlaying] = useState(false)
  const [working, setWorking] = useState<null | 'save' | 'mp3' | 'wav'>(null)
  const token = useRef(0)
  const src = useRef<AudioBufferSourceNode[]>([])
  const origBuf = useRef<AudioBuffer | null>(null)
  const gens = useRef(0)
  const lyr = useLyricLines(song)
  const startedAt = useRef(0)
  const [pbSec, setPbSec] = useState(0)
  const [qOk, setQOk] = useState(false)

  const stopPlay = useCallback(() => {
    src.current.forEach((n) => { n.onended = null; try { n.stop() } catch { /* already stopped */ } })
    src.current = []
    setPlaying(false)
  }, [])

  // reset when a different take opens
  useEffect(() => {
    if (!open) { stopPlay(); return }
    setRender(null)
    setError(null)
    setQOk(false)
    origBuf.current = null
    gens.current = 0
    return stopPlay
  }, [open, take, stopPlay])

  // follow playback for the lyric line
  useEffect(() => {
    if (!playing || !take || !lyr.lines.length) return
    let raf = 0
    let last = 0
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      if (t - last < 33) return
      last = t
      setPbSec(take.recStartSec + (getAudioContext().currentTime - startedAt.current))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, take, lyr.lines.length])

  // persist settings
  useEffect(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(settings)) } catch { /* ignore */ } }, [settings])

  // render (debounced after the first)
  useEffect(() => {
    if (!open || !take || !songBuffer) return
    const my = ++token.current
    const first = gens.current++ === 0
    const timer = window.setTimeout(async () => {
      setBusy(true)
      setError(null)
      setProg({ f: 0, stage: 'Starting' })
      try {
        const r = await renderCover(take, song, songBuffer, settings, (f, stage) => { if (my === token.current) setProg({ f, stage }) })
        if (my !== token.current) return
        setRender(r)
      } catch (e) {
        if (my !== token.current) return
        const m = e instanceof Error ? e.message : ''
        setError(m && m !== 'not ready' ? `We could not tune this take: ${m}` : 'We could not tune this take. Try again, or record a cleaner pass with headphones on.')
      } finally {
        if (my === token.current) setBusy(false)
      }
    }, first ? 0 : 400)
    return () => window.clearTimeout(timer)
  }, [open, take, song, songBuffer, settings])

  const patch = (p: Partial<CoverSettings>) => setSettings((s) => ({ ...s, ...p }))
  const presetOn = (id: string) => {
    const pr = COVER_PRESETS.find((x) => x.id === id)
    if (!pr) return false
    return (Object.keys(pr.patch) as (keyof CoverSettings)[]).every((k) => JSON.stringify(settings[k]) === JSON.stringify(pr.patch[k]))
  }

  const play = async () => {
    if (playing) { stopPlay(); return }
    if (!render || !take) return
    try {
      const ctx = getAudioContext()
      if (ctx.state === 'suspended') await ctx.resume()
      const nodes: AudioBufferSourceNode[] = []
      if (ab === 'tuned') {
        const s = ctx.createBufferSource()
        s.buffer = render.mix
        s.connect(ctx.destination)
        nodes.push(s)
        s.onended = () => { src.current = []; setPlaying(false) }
        s.start()
      } else {
        if (!origBuf.current) origBuf.current = await ctx.decodeAudioData(await take.blob.arrayBuffer())
        const v = ctx.createBufferSource()
        v.buffer = origBuf.current
        const vg = ctx.createGain()
        vg.gain.value = settings.vocalGain
        v.connect(vg).connect(ctx.destination)
        nodes.push(v)
        if (songBuffer) {
          const b = ctx.createBufferSource()
          b.buffer = songBuffer
          const bg = ctx.createGain()
          bg.gain.value = settings.backingGain
          b.connect(bg).connect(ctx.destination)
          nodes.push(b)
          b.start(0, Math.max(0, Math.min(songBuffer.duration - 0.01, take.recStartSec)))
        }
        v.onended = () => { src.current.forEach((n) => { try { n.stop() } catch { /* done */ } }); src.current = []; setPlaying(false) }
        v.start()
      }
      src.current = nodes
      startedAt.current = ctx.currentTime
      setPlaying(true)
    } catch {
      stopPlay()
      toast('Could not play the preview.', 'warn')
    }
  }

  // A/B switch while playing: restart on the other version
  const switchAb = (v: 'tuned' | 'original') => { stopPlay(); setAb(v) }

  const title = `${song.title} cover`
  const doExport = async (fmt: 'mp3' | 'wav') => {
    if (!render) return
    setWorking(fmt)
    try {
      const blob = await exportCover(render, fmt, (f, stage) => setProg({ f, stage }))
      await shareOrDownload(blob, `${slugify(title)}.${fmt}`)
      toast(`Exported ${fmt.toUpperCase()}`, 'ok')
    } catch {
      toast(`Could not export ${fmt.toUpperCase()}. Please try again.`, 'warn')
    } finally { setWorking(null) }
  }
  const doSave = async () => {
    if (!render) return
    setWorking('save')
    try {
      const blob = await exportCover(render, 'mp3')
      await saveCover({
        id: newCoverId(),
        songId: song.id,
        title,
        createdAt: Date.now(),
        durationSec: render.mix.duration,
        format: 'mp3',
        sizeBytes: blob.size,
        settings,
        inTuneBefore: render.analysis.inTuneBefore,
        inTuneAfter: render.analysis.inTuneAfter,
      }, blob)
      toast('Saved to My covers', 'ok')
      onSaved?.()
    } catch {
      toast('Could not save this cover. Your device may be out of space.', 'warn')
    } finally { setWorking(null) }
  }

  const a = render?.analysis
  const summary = useMemo(() => (a ? `In tune ${Math.round(a.inTuneBefore)}% to ${Math.round(a.inTuneAfter)}%` : ''), [a])
  const close = () => { stopPlay(); onClose() }
  const q = a?.quality
  const qProblem = !!q && (q.level !== 'ok' || q.sync !== 'ok')
  const qSevere = !!q && (q.level === 'very-low' || q.sync === 'off')
  const retake = () => { close(); onRetake?.() }

  return (
    <Sheet open={open} onClose={close} title="Cover Studio" className="max-h-[94dvh] max-w-[720px] sm:mb-4 sm:rounded-2xl">
      <p className="-mt-2 mb-4 flex items-center gap-2 text-meta text-fg-2">
        <Wand2 className="size-4 text-flare" aria-hidden />
        Tuned in your own voice, on your device. Nothing is uploaded.
      </p>

      {error && (
        <p role="alert" className="mb-4 flex items-start gap-2 text-meta text-off"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</p>
      )}

      {busy && (
        <div className="mb-4" aria-live="polite">
          <div className="mb-1.5 flex justify-between text-meta text-fg-2"><span>{prog.stage}</span><span className="font-mono tabular-nums">{Math.round(prog.f * 100)}%</span></div>
          <ProgressBar value={Math.max(0.03, prog.f)} label="Rendering your cover" />
        </div>
      )}

      {render && a && q && qProblem && !qOk && (
        <div role="alert" className="surface-2 mb-4 rounded-xl border border-off/40 p-3">
          <p className="flex items-start gap-2 text-meta font-semibold"><AlertCircle className="mt-0.5 size-4 shrink-0 text-off" aria-hidden />Check this take before you save it</p>
          <ul className="mt-1.5 space-y-1 text-meta text-fg-2">
            {q.issues.map((t) => <li key={t}>{t}</li>)}
          </ul>
          {q.limited && <p className="mt-1.5 text-micro text-fg-3">To avoid odd artifacts we limited the correction to 50% for this take.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {onRetake && <Button onClick={retake}>Record again</Button>}
            <Button variant="ghost" onClick={() => setQOk(true)}>{qSevere ? 'Continue anyway' : 'Continue'}</Button>
          </div>
        </div>
      )}

      {render && a && a.bleedDetected && (
        <div className="surface-2 mb-4 rounded-xl p-3">
          <p className="flex items-start gap-2 text-meta text-fg-2"><Headphones className="mt-0.5 size-4 shrink-0 text-flare" aria-hidden />{a.bleedCancelled ? 'We removed the song that leaked into your mic.' : 'The song is leaking into your mic.'} Headphones give the cleanest take.</p>
          <SegmentedControl<CoverSettings['bleedCancel']>
            aria-label="Song removal"
            className="mt-2 max-w-[320px]"
            value={settings.bleedCancel ?? 'auto'}
            onChange={(v) => patch({ bleedCancel: v })}
            options={[{ value: 'auto', label: 'Auto' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
          />
        </div>
      )}

      <SectionHead n="Preview" />
      <div className={cn('surface-2 rounded-xl p-3 transition-opacity', busy && 'opacity-70')}>
        {render && a ? (
          <>
            <CoverCurves analysis={a} strength={settings.strength} />
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-micro text-fg-3" aria-hidden>
              <span className="flex items-center gap-1.5"><i className="h-1 w-4 rounded-full bg-violet/60" />Target</span>
              <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded-full bg-fg-3/60" />As sung</span>
              <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded-full bg-flare" />Corrected</span>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-line pt-3">
              <p className="text-meta font-semibold">{summary}</p>
              <p className="text-micro text-fg-3">Auto-sync found {a.alignMs >= 0 ? '+' : ''}{Math.round(a.alignMs)} ms</p>
            </div>
          </>
        ) : (
          <div className="grid h-[120px] place-items-center text-meta text-fg-3">{busy ? 'Rendering your cover' : 'Preview appears here'}</div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <Button icon={playing ? <Pause /> : <Play className="fill-current" />} onClick={() => void play()} disabled={!render}>
            {playing ? 'Pause' : 'Play'}
          </Button>
          <SegmentedControl
            aria-label="Compare versions"
            className="min-w-0 flex-1 sm:max-w-[320px]"
            value={ab}
            onChange={switchAb}
            options={[{ value: 'original', label: 'Original take' }, { value: 'tuned', label: 'Tuned' }]}
          />
        </div>
        {lyr.lines.length > 0 && (
          <div className="mt-3 rounded-lg bg-ink-900/5 px-3 py-3">
            <KaraokeLines lines={lyr.lines} nowSec={playing ? pbSec : (take?.recStartSec ?? 0)} variant="inline" />
          </div>
        )}
      </div>

      <SectionHead n="Style" />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Presets">
        {COVER_PRESETS.map((p) => (
          <Chip key={p.id} selected={presetOn(p.id)} onClick={() => patch(p.patch)}>{p.label}</Chip>
        ))}
      </div>
      <div className="surface-2 mt-3 grid gap-x-6 gap-y-3 rounded-xl p-3 md:grid-cols-2">
        <div className="md:col-span-2">
          <p className="mb-1.5 text-meta font-semibold">Tune to</p>
          <SegmentedControl<TuneTarget>
            aria-label="Tuning target"
            value={settings.target}
            onChange={(v) => patch({ target: v })}
            options={[{ value: 'melody', label: 'Melody' }, { value: 'scale', label: 'Key' }, { value: 'chromatic', label: 'Semitones' }]}
          />
        </div>
        <Slide id="cv-strength" label="Correction strength" value={settings.strength} min={0} max={1} step={0.05} onChange={(v) => patch({ strength: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
        <Slide id="cv-speed" label="Retune speed" value={settings.speedMs} min={0} max={200} step={5} onChange={(v) => patch({ speedMs: v })} fmt={(v) => (v === 0 ? 'instant' : `${v} ms`)} ends={['Robotic', 'Natural']} />
      </div>

      <SectionHead n="Mix" />
      <div className="surface-2 grid gap-x-6 gap-y-3 rounded-xl p-3 md:grid-cols-2">
        <Slide id="cv-nudge" label="Sync nudge" hint={a ? `auto ${a.alignMs >= 0 ? '+' : ''}${Math.round(a.alignMs)} ms, plus` : undefined} value={settings.nudgeMs} min={-300} max={300} step={5} onChange={(v) => patch({ nudgeMs: v })} fmt={(v) => `${v > 0 ? '+' : ''}${v} ms`} ends={['Earlier', 'Later']} />
        <Slide id="cv-reverb" label="Reverb" value={settings.reverb} min={0} max={1} step={0.05} onChange={(v) => patch({ reverb: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
        <Slide id="cv-vocal" label="Your vocal level" value={settings.vocalGain} min={0} max={1.5} step={0.05} onChange={(v) => patch({ vocalGain: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
        <Slide id="cv-backing" label="Backing level" value={settings.backingGain} min={0} max={1.5} step={0.05} onChange={(v) => patch({ backingGain: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        <Toggle label="Harmonies" hint="Choir of You" on={settings.harmonies.length > 0} onChange={(v) => patch({ harmonies: v ? CHOIR : [] })} />
        <Toggle label="Reduce original vocal" hint="Best on centred vocals" on={settings.vocalReduction} onChange={(v) => patch({ vocalReduction: v })} />
        <Toggle label="Polish" hint="Compressor and limiter" on={settings.polish} onChange={(v) => patch({ polish: v })} />
      </div>

      <SectionHead n="Export" />
      <div className="sticky -bottom-8 z-10 -mx-5 -mb-8 border-t border-line bg-ink-850 px-5 pb-8 pt-3">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button className="col-span-2 sm:col-auto" icon={<Save />} loading={working === 'save'} disabled={!render || !!working} onClick={() => void doSave()}>Save to My covers</Button>
          <Button variant="surface" icon={<Download />} loading={working === 'mp3'} disabled={!render || !!working} onClick={() => void doExport('mp3')}>Export MP3</Button>
          <Button variant="surface" icon={<Download />} loading={working === 'wav'} disabled={!render || !!working} onClick={() => void doExport('wav')}>Export WAV</Button>
          <Button variant="surface" className="col-span-2 sm:col-auto" icon={<Share2 />} disabled={!render || !!working} onClick={() => { stopPlay(); setShareOpen(true) }}>Share card</Button>
        </div>
      </div>
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        data={render ? coverCardData({ title: song.title, artist: song.artist, analysis: render.analysis, inTuneBefore: render.analysis.inTuneBefore, inTuneAfter: render.analysis.inTuneAfter }) : null}
        getAudio={render ? () => Promise.resolve(render.mix) : undefined}
      />
    </Sheet>
  )
}
