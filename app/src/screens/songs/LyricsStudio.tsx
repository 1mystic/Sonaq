import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AudioWaveform, Download, FileText, FileUp, Minus, Music2, Pause, Play, Plus, Redo2, RotateCcw, Save, SkipBack, SkipForward, Sparkles, Undo2, Wand2, X,
} from 'lucide-react'
import { Badge, Button, Card, Chip, EmptyState, IconButton, Reveal, Screen, TopBar, cn, useToast } from '@/ui'
import { computePeaks, contourToNotes, notesToPhrases } from '@/songs/dsp'
import {
  alignToOnsets, autoTimeFromPhrases, cleanPaste, detectOnsets, effEnd, fmtStamp, hasStamps, lineAt, parseLrc, parseLyricsJson, toJson, toLrc, type TimedLine,
} from '@/songs/lyrics'
import type { Song } from '@/songs/types'
import { KaraokeLines, useLyricLines } from './KaraokeLines'
import { usePlayerState } from './Transport'
import { usePosition, useSongPlayer } from './useStudio'
import { TapPanel } from './lyrics-studio/TapPanel'
import { Timeline } from './lyrics-studio/Timeline'
import { TimingsTable } from './lyrics-studio/TimingsTable'
import { newId, toLines, toRows, type Row } from './lyrics-studio/types'

const PEAKS_PER_SEC = 100
const REACTION = 0.1
const HOLD_MIN_MS = 280
const r3 = (n: number) => Math.round(n * 1000) / 1000
const sortRows = (rows: Row[]) => [...rows].sort((a, b) => a.t - b.t)
const draftKey = (id: string) => `sonaq-lyrics-draft-${id}`

export default function LyricsStudio() {
  const { id } = useParams()
  const nav = useNavigate()
  const { song, update, player, mono, loading, error } = useSongPlayer(id)
  if (loading || !song || !player || !mono) {
    return (
      <Screen>
        <TopBar title="Lyrics Studio" backTo={`/songs/${id ?? ''}`} />
        {error ? (
          <Card className="mx-auto mt-8 max-w-[520px]">
            <EmptyState icon={<Music2 />} title="Could not open this song" body={error} action={<Button onClick={() => nav('/songs')}>Back to library</Button>} />
          </Card>
        ) : (
          <p className="mt-10 text-center text-meta text-fg-2" aria-live="polite">Opening song...</p>
        )}
      </Screen>
    )
  }
  return <Studio song={song} update={update} player={player} mono={mono} />
}

function beep(ctx: AudioContext, high: boolean) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.frequency.value = high ? 1320 : 880
  g.gain.setValueAtTime(0.0001, ctx.currentTime)
  g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12)
  o.connect(g).connect(ctx.destination)
  o.start()
  o.stop(ctx.currentTime + 0.14)
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

interface StudioProps {
  song: Song
  update: (p: Partial<Song> | ((s: Song) => Partial<Song>)) => void
  player: NonNullable<ReturnType<typeof useSongPlayer>['player']>
  mono: { data: Float32Array; sr: number }
}

function Studio({ song, update, player, mono }: StudioProps) {
  const { toast } = useToast()
  const pState = usePlayerState(player)
  const pos = usePosition(player)
  const init = useLyricLines(song)
  const duration = song.durationSec

  const [rows, setRowsState] = useState<Row[]>(() => toRows(init.lines))
  const rowsRef = useRef(rows)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [snap, setSnap] = useState(true)
  const [savedJson, setSavedJson] = useState(() => toJson(init.lines))
  const [draft, setDraft] = useState<{ lines: TimedLine[]; savedAt: number } | null>(null)
  const [textOpen, setTextOpen] = useState(false)
  const [text, setText] = useState('')
  const [previewId, setPreviewId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  /* ---------- derived audio data ---------- */
  const peaks = useMemo(() => computePeaks(mono.data, Math.max(100, Math.ceil(duration * PEAKS_PER_SEC))), [mono, duration])
  const onsets = useMemo(() => detectOnsets(mono.data, mono.sr), [mono])
  const contour = song.referenceContour
  const phrases = useMemo(() => (contour ? notesToPhrases(contourToNotes(contour.track, contour.hz)) : []), [contour])

  const lines = useMemo(() => toLines(rows), [rows])
  const curJson = useMemo(() => toJson(lines), [lines])
  const dirty = curJson !== savedJson
  const selIdx = rows.findIndex((r) => r.id === selectedId)

  /* ---------- rows + history ---------- */
  const hist = useRef<{ past: Row[][]; future: Row[][] }>({ past: [], future: [] })
  const lastKey = useRef<{ k: string; at: number } | null>(null)
  const setRows = useCallback((next: Row[]) => { rowsRef.current = next; setRowsState(next) }, [])
  const snapshot = useCallback(() => {
    hist.current.past.push(rowsRef.current)
    if (hist.current.past.length > 100) hist.current.past.shift()
    hist.current.future = []
    lastKey.current = null
  }, [])
  const commit = useCallback((next: Row[], key?: string) => {
    const now = Date.now()
    if (!key || !lastKey.current || lastKey.current.k !== key || now - lastKey.current.at > 1500) snapshot()
    lastKey.current = key ? { k: key, at: now } : null
    setRows(next)
  }, [setRows, snapshot])
  const undo = useCallback(() => {
    const prev = hist.current.past.pop()
    if (!prev) return
    hist.current.future.push(rowsRef.current)
    lastKey.current = null
    setRows(prev)
  }, [setRows])
  const redo = useCallback(() => {
    const nx = hist.current.future.pop()
    if (!nx) return
    hist.current.past.push(rowsRef.current)
    setRows(nx)
  }, [setRows])

  /* ---------- draft autosave + restore ---------- */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey(song.id))
      if (!raw) return
      const d = JSON.parse(raw) as { lines: TimedLine[]; savedAt: number }
      if (Array.isArray(d.lines) && d.lines.length && toJson(d.lines) !== savedJson) setDraft(d)
      else localStorage.removeItem(draftKey(song.id))
    } catch { /* ignore a corrupt draft */ }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (draft) return
    const h = setTimeout(() => {
      try {
        if (dirty) localStorage.setItem(draftKey(song.id), JSON.stringify({ savedAt: Date.now(), lines }))
        else localStorage.removeItem(draftKey(song.id))
      } catch { /* storage full or blocked */ }
    }, 500)
    return () => clearTimeout(h)
  }, [curJson, dirty, draft, song.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback(() => {
    update({ lyrics: lines.map((l) => l.text).join('\n'), lyricsTimed: lines.length ? lines : undefined })
    setSavedJson(curJson)
    try { localStorage.removeItem(draftKey(song.id)) } catch { /* ignore */ }
    toast('Lyrics saved.', 'ok')
  }, [lines, curJson, update, song.id, toast])

  /* ---------- selection, seek, preview ---------- */
  const seek = useCallback((t: number) => player.seek(Math.max(0, Math.min(duration, t))), [player, duration])
  const selectRow = (id: string) => setSelectedId(id)
  const rowClick = (r: Row) => {
    player.pause()
    setPreviewId(null)
    setSelectedId(r.id)
    seek(r.t)
    const i = rowsRef.current.findIndex((x) => x.id === r.id)
    if (i >= 0) { cursor.current = i; setCursorState(i) }
  }
  const preview = (r: Row, end: number) => {
    seek(r.t)
    setSelectedId(r.id)
    setPreviewId(r.id)
    void player.play()
    previewEnd.current = end
  }
  const previewEnd = useRef(0)
  const stopPreview = () => { player.pause(); setPreviewId(null) }
  useEffect(() => {
    if (previewId && (pos >= previewEnd.current || !pState.playing)) {
      if (pos >= previewEnd.current) player.pause()
      setPreviewId(null)
    }
  }, [pos, pState.playing, previewId, player])

  /* ---------- edits ---------- */
  const edit = (id: string, patch: Partial<Row>) => {
    const timeEdit = 't' in patch || 'e' in patch
    const next = rowsRef.current.map((r) => (r.id === id ? { ...r, ...patch } : r))
    commit(timeEdit ? sortRows(next) : next, `${id}:${timeEdit ? 'time' : 'text'}`)
  }
  const remove = (id: string) => {
    commit(rowsRef.current.filter((r) => r.id !== id))
    if (selectedId === id) setSelectedId(null)
  }
  const nudge = (ms: number, all: boolean) => {
    if (!all && selIdx < 0) { toast('Select a line first, or nudge all.', 'info'); return }
    const d = ms / 1000
    commit(rowsRef.current.map((r, i) => (!all && i !== selIdx ? r : { ...r, t: r3(Math.max(0, r.t + d)), ...(r.e != null ? { e: r3(Math.max(0.1, r.e + d)) } : {}) })), `nudge:${all}`)
  }

  const spread = (items: { text: string; sub?: string }[]): Row[] => {
    const t = phrases.length
      ? autoTimeFromPhrases(items.map((i) => i.text), phrases)
      : items.map((i, k) => ({ t: r3((k * Math.max(1, duration - 4)) / Math.max(1, items.length)), text: i.text }))
    return t.map((l, k) => ({ id: newId(), t: l.t, text: l.text, ...(items[k].sub ? { sub: items[k].sub } : {}) }))
  }

  const autoMelody = () => {
    if (!rows.length) { toast('Add lyrics first.', 'warn'); return }
    if (!phrases.length) { toast('No melody found for this song yet. Open Song Studio and extract the melody.', 'warn'); return }
    const t = autoTimeFromPhrases(rows.map((r) => r.text), phrases)
    commit(rows.map((r, i) => ({ id: r.id, t: t[i].t, text: r.text, ...(r.sub ? { sub: r.sub } : {}) })))
    toast('Lines spread over the melody.', 'ok')
  }
  const autoAlign = () => {
    if (!rows.length) return
    const { lines: out, moved } = alignToOnsets(lines, onsets, 0.4)
    commit(rows.map((r, i) => ({ ...out[i], id: r.id })))
    toast(moved ? `Snapped ${moved} line${moved === 1 ? '' : 's'} to vocal onsets.` : 'Lines already sit on their onsets.', moved ? 'ok' : 'info')
  }

  /* ---------- lyrics text, import, export ---------- */
  const openText = () => { setText(rows.map((r) => (r.sub ? `${r.text} | ${r.sub}` : r.text)).join('\n')); setTextOpen(true) }
  const applyText = () => {
    if (hasStamps(text)) { importLrc(text); setTextOpen(false); return }
    const items = cleanPaste(text)
    if (!items.length) { toast('Nothing to apply.', 'warn'); return }
    const old = rowsRef.current
    if (old.length === items.length) {
      commit(old.map((r, i) => ({ ...r, text: items[i].text, sub: items[i].sub })))
      toast('Text updated, timings kept.', 'ok')
    } else {
      commit(spread(items))
      toast('Line count changed, so timings were reset. Try Auto-time or Tap.', 'info')
    }
    setTextOpen(false)
  }
  const importLrc = (src: string) => {
    const l = parseLrc(src)
    if (!l.length) { toast('No timed lines found.', 'warn'); return }
    commit(toRows(l))
    toast(`Imported ${l.length} lines.`, 'ok')
  }
  const onFile = async (f: File | undefined) => {
    if (!f) return
    const src = await f.text()
    const trimmed = src.trim()
    if (trimmed.startsWith('{') || trimmed.startsWith('[{') || trimmed.startsWith('[\n')) {
      const l = parseLyricsJson(src)
      if (l.length) { commit(toRows(l)); toast(`Imported ${l.length} lines.`, 'ok'); return }
    }
    if (hasStamps(src)) { importLrc(src); return }
    const items = cleanPaste(src)
    if (!items.length) { toast('Could not read any lyrics from that file.', 'warn'); return }
    commit(spread(items))
    toast(`Imported ${items.length} lines. Use Auto-time or Tap to set timing.`, 'info')
  }
  const exportAs = (kind: 'lrc' | 'json') => {
    if (!lines.length) { toast('Nothing to export.', 'warn'); return }
    const base = song.title.replace(/[^\w\- ]+/g, '').trim() || 'lyrics'
    if (kind === 'lrc') download(`${base}.lrc`, toLrc(lines), 'text/plain')
    else download(`${base}.json`, toJson(lines), 'application/json')
  }

  /* ---------- tap to sync ---------- */
  const [tapActive, setTapActive] = useState(false)
  const [countIn, setCountIn] = useState<number | null>(null)
  const [cursor_, setCursorState] = useState(0)
  const cursor = useRef(0)
  const tapRef = useRef({ active: false, counting: false })
  const stack = useRef<Row[][]>([])
  const held = useRef<{ idx: number; at: number } | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const actx = useRef<AudioContext | null>(null)
  const setCursor = (n: number) => { cursor.current = n; setCursorState(n) }

  const stopTap = useCallback((finish = true) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    tapRef.current = { active: false, counting: false }
    setTapActive(false)
    setCountIn(null)
    held.current = null
    if (finish) setRows(sortRows(rowsRef.current))
  }, [setRows])
  useEffect(() => () => { timers.current.forEach(clearTimeout); void actx.current?.close() }, [])

  const startTap = () => {
    if (!rowsRef.current.length) return
    if (cursor.current >= rowsRef.current.length) setCursor(0)
    snapshot()
    stack.current = []
    tapRef.current = { active: true, counting: true }
    setTapActive(true)
    player.pause()
    if (!actx.current) { try { actx.current = new AudioContext() } catch { /* no audio context */ } }
    void actx.current?.resume()
    const step = 650
    const tick = (n: number) => {
      setCountIn(n)
      if (actx.current) beep(actx.current, false)
      timers.current.push(setTimeout(() => {
        if (n > 1) tick(n - 1)
        else {
          if (actx.current) beep(actx.current, true)
          setCountIn(null)
          tapRef.current.counting = false
          void player.play()
        }
      }, step))
    }
    tick(3)
  }

  const tapDown = () => {
    if (!tapRef.current.active || tapRef.current.counting) return
    const idx = cursor.current
    const cur = rowsRef.current
    if (idx >= cur.length) return
    stack.current.push(cur)
    const t = r3(Math.max(0, player.getPosition() - REACTION))
    const next = cur.map((r) => ({ ...r }))
    next[idx] = { ...next[idx], t, e: undefined }
    if (idx > 0 && next[idx - 1].e != null && next[idx - 1].e! > t) next[idx - 1].e = r3(Math.max(next[idx - 1].t + 0.05, t - 0.02))
    for (let k = idx + 1; k < next.length; k++) {
      const min = next[k - 1].t + 0.05
      if (next[k].t >= min) break
      const d = min - next[k].t
      next[k] = { ...next[k], t: r3(min), ...(next[k].e != null ? { e: r3(next[k].e! + d) } : {}) }
    }
    setRows(next)
    held.current = { idx, at: performance.now() }
    setSelectedId(next[idx].id)
    setCursor(idx + 1)
    if (idx + 1 >= next.length) {
      // wait for the release so the last line can get an end time
      timers.current.push(setTimeout(() => { if (tapRef.current.active) { stopTap(); toast('All lines tapped.', 'ok') } }, 900))
    }
  }
  const tapUp = () => {
    const h = held.current
    held.current = null
    if (!h || performance.now() - h.at < HOLD_MIN_MS) return
    const cur = rowsRef.current
    const r = cur[h.idx]
    if (!r) return
    const nextT = cur[h.idx + 1]?.t ?? Infinity
    const e = r3(Math.min(nextT - 0.02, player.getPosition() - REACTION))
    if (e > r.t + 0.1) setRows(cur.map((x, k) => (k === h.idx ? { ...x, e } : x)))
  }
  const tapUndo = () => {
    const prev = stack.current.pop()
    if (!prev) return
    setRows(prev)
    setCursor(Math.max(0, cursor.current - 1))
    held.current = null
  }

  /* ---------- keyboard ---------- */
  const keyRef = useRef<(e: KeyboardEvent, down: boolean) => void>(() => {})
  keyRef.current = (e, down) => {
    const el = e.target as HTMLElement | null
    const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
    if (typing) return
    const tapping = tapRef.current.active
    if (e.code === 'Space') {
      if (tapping) {
        e.preventDefault()
        if (down) { if (!e.repeat) tapDown() } else tapUp()
        return
      }
      if (!down || e.repeat || (el && (el.tagName === 'BUTTON' || el.tagName === 'A'))) return
      e.preventDefault()
      void player.toggle()
      return
    }
    if (!down || e.altKey) return
    const mod = e.metaKey || e.ctrlKey
    const k = e.key
    if (mod && k.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return }
    if (mod && k.toLowerCase() === 's') { e.preventDefault(); save(); return }
    if (mod) return
    if (k === 'Backspace' && tapping) { e.preventDefault(); tapUndo(); return }
    if (k === 'Escape' && tapping) { stopTap(); return }
    const lk = k.toLowerCase()
    if (lk === 'j') seek(player.getPosition() - 5)
    else if (lk === 'l') seek(player.getPosition() + 5)
    else if (lk === 'k') void player.toggle()
    else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault()
      nudge(k === 'ArrowLeft' ? -50 : 50, e.shiftKey)
    } else if (k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault()
      const cur = rowsRef.current
      if (!cur.length) return
      const i = Math.max(0, Math.min(cur.length - 1, (selIdx < 0 ? (k === 'ArrowDown' ? -1 : cur.length) : selIdx) + (k === 'ArrowDown' ? 1 : -1)))
      setSelectedId(cur[i].id)
      seek(cur[i].t)
    }
  }
  useEffect(() => {
    const d = (e: KeyboardEvent) => keyRef.current(e, true)
    const u = (e: KeyboardEvent) => keyRef.current(e, false)
    window.addEventListener('keydown', d)
    window.addEventListener('keyup', u)
    return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u) }
  }, [])

  /* ---------- render ---------- */
  const lp = lineAt(lines, pos)
  const curSub = lp.index >= 0 ? lines[lp.index].sub : undefined
  const unsynced = !song.lyricsTimed?.length && rows.length > 0 && !dirty
  const fmtPrecise = (t: number) => fmtStamp(t)

  const tapPanel = (
    <Card className="order-1 lg:order-none lg:col-start-2 lg:row-start-1">
      <TapPanel
        rows={rows} cursor={cursor_} active={tapActive} countIn={countIn} rate={pState.rate}
        onRate={(r) => player.setRate(r)} onStart={startTap} onStop={() => stopTap()} onUndo={tapUndo} onTapDown={tapDown} onTapUp={tapUp}
      />
    </Card>
  )

  return (
    <Screen>
      <TopBar
        title="Lyrics Studio"
        backTo={`/songs/${song.id}`}
        action={<Button size="sm" icon={<Save />} onClick={save} disabled={!dirty}>Save</Button>}
      />

      {draft && (
        <Reveal>
          <Card className="mb-4 flex flex-wrap items-center gap-3" role="status">
            <RotateCcw className="size-[18px] text-fg-2" aria-hidden />
            <p className="min-w-0 flex-1 text-meta">An unsaved draft from {new Date(draft.savedAt).toLocaleString()} was found ({draft.lines.length} lines).</p>
            <Button size="sm" onClick={() => { commit(toRows(draft.lines)); setDraft(null); toast('Draft restored.', 'ok') }}>Restore</Button>
            <Button size="sm" variant="surface" icon={<X />} onClick={() => { try { localStorage.removeItem(draftKey(song.id)) } catch { /* ignore */ } setDraft(null) }}>Discard</Button>
          </Card>
        </Reveal>
      )}

      <Reveal>
        <Card className="mb-4 space-y-3">
          <div className="flex min-h-[7.5rem] flex-col items-center justify-center">
            {lines.length ? (
              <>
                <KaraokeLines lines={lines} nowSec={pos} variant="inline" />
                {curSub && <p className="mt-1 text-meta text-fg-2">{curSub}</p>}
              </>
            ) : <p className="text-meta text-fg-2">Add lyrics to see the live preview.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <IconButton icon={<SkipBack />} aria-label="Back 5 seconds (J)" size={44} onClick={() => seek(pos - 5)} />
            <IconButton icon={pState.playing ? <Pause /> : <Play />} aria-label={pState.playing ? 'Pause (K)' : 'Play (K)'} variant="accent" size={48} onClick={() => void player.toggle()} />
            <IconButton icon={<SkipForward />} aria-label="Forward 5 seconds (L)" size={44} onClick={() => seek(pos + 5)} />
            <span className="font-mono text-meta tabular-nums text-fg-2" aria-live="off">{fmtPrecise(pos)} / {fmtPrecise(duration)}</span>
            <div className="ml-auto flex items-center gap-2">
              <IconButton icon={<Undo2 />} aria-label="Undo" size={44} onClick={undo} />
              <IconButton icon={<Redo2 />} aria-label="Redo" size={44} onClick={redo} />
              {dirty && <Badge tone="neutral">Unsaved</Badge>}
              {unsynced && <Badge tone="neutral">Not synced</Badge>}
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
        {tapPanel}

        <Reveal className="order-2 min-w-0 lg:order-none lg:col-start-1 lg:row-start-1">
          <Card className="min-w-0">
            <Timeline
              duration={duration} peaks={peaks} peaksPerSec={peaks.length / duration} onsets={onsets}
              rows={rows} selectedId={selectedId} position={pos} playing={pState.playing}
              snap={snap} onSnap={setSnap} onSeek={seek} onSelect={selectRow}
              onChange={setRows} onDragStart={snapshot}
            />
          </Card>
        </Reveal>

        <Reveal className="order-3 min-w-0 lg:order-none lg:col-start-1 lg:row-start-2">
          <Card className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-body font-semibold">Line timings</h2>
              <span className="text-micro text-fg-3">Click a row to jump there</span>
            </div>
            <TimingsTable
              rows={rows} selectedId={selectedId} position={pos} previewId={previewId}
              onEdit={edit} onDelete={remove} onRowClick={rowClick} onPreview={preview} onStopPreview={stopPreview}
            />
            <p className="text-micro text-fg-3">Keys: Space tap or play, J K L seek, arrows nudge 50 ms (Shift for all lines), Up and Down pick a line, Ctrl+Z undo, Ctrl+S save.</p>
          </Card>
        </Reveal>

        <Reveal className="order-4 min-w-0 lg:order-none lg:col-start-2 lg:row-start-2">
          <Card className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-body font-semibold">Auto timing</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="surface" size="sm" icon={<Wand2 />} onClick={autoMelody}>Auto-time from melody</Button>
                <Button variant="surface" size="sm" icon={<Sparkles />} onClick={autoAlign}>Auto-align to onsets</Button>
              </div>
              <p className="text-micro text-fg-3">Auto-align moves each start to the nearest rise in the mix within 0.4 s.</p>
            </div>
            <div className="space-y-2">
              <h3 className="text-body font-semibold">Nudge</h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-14 text-micro text-fg-3">Selected</span>
                <Chip onClick={() => nudge(-50, false)} icon={<Minus />}>50 ms</Chip>
                <Chip onClick={() => nudge(50, false)} icon={<Plus />}>50 ms</Chip>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-14 text-micro text-fg-3">All</span>
                <Chip onClick={() => nudge(-50, true)} icon={<Minus />}>50 ms</Chip>
                <Chip onClick={() => nudge(50, true)} icon={<Plus />}>50 ms</Chip>
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-body font-semibold">Lyrics</h3>
              {textOpen ? (
                <div className="space-y-2">
                  <textarea
                    value={text} onChange={(e) => setText(e.target.value)} rows={9}
                    placeholder={'One line per row. Add a translation with  line | translation.\nSection tags like [Chorus] are removed.'}
                    aria-label="Lyrics text"
                    className="field w-full resize-y rounded-md p-3 text-meta"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={applyText}>Apply</Button>
                    <Button size="sm" variant="surface" onClick={() => setTextOpen(false)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <Button variant="surface" size="sm" icon={<FileText />} onClick={openText}>{rows.length ? 'Edit lyrics text' : 'Paste lyrics'}</Button>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="text-body font-semibold">Import and export</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="surface" size="sm" icon={<FileUp />} onClick={() => fileRef.current?.click()}>Import</Button>
                <Button variant="surface" size="sm" icon={<Download />} onClick={() => exportAs('lrc')}>LRC</Button>
                <Button variant="surface" size="sm" icon={<Download />} onClick={() => exportAs('json')}>JSON</Button>
              </div>
              <input ref={fileRef} type="file" accept=".lrc,.json,.txt,text/plain,application/json" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} aria-label="Import lyrics file" />
            </div>
            <p className={cn('flex items-center gap-2 text-micro text-fg-3')}>
              <AudioWaveform className="size-4" aria-hidden /> {onsets.length} vocal onsets found, {rows.length} lines, {rows.length ? `ends ${fmtStamp(effEnd(lines, rows.length - 1))}` : 'no lines'}.
            </p>
          </Card>
        </Reveal>
      </div>
    </Screen>
  )
}
