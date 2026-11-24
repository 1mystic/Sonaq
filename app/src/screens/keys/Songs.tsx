import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Headphones, Music, RotateCcw, Square, Keyboard as KeyboardIcon, Minus, Plus } from 'lucide-react'
import { stopAll } from '@/audio'
import { Button, Card, Chip, EmptyState, Reveal, Screen, Stagger, Stars, TopBar, TwoPane, cn } from '@/ui'
import { KEYS_SONGS, barInfo, chordMidis, getKeysSong, mod12, parseSeq, pcName, pretty, rangeFor, sargamOf } from '@/content/keys'
import { KEYS_BASE, LabelSwitch } from './common'
import { scheduleNotes } from './Drills'
import { PlayKeyboard, useKeyInput, useOnKey } from './PlayKeyboard'
import type { KeyboardHandle } from './PlayKeyboard'
import { Staff } from './Staff'
import { useKeys } from './store'

function Level({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`Level ${n} of 3`}>
      {[1, 2, 3].map((i) => <span key={i} className={cn('size-2 rounded-full', i <= n ? 'bg-violet' : 'bg-ink-700')} />)}
    </span>
  )
}

export function SongList() {
  const nav = useNavigate()
  const [lvl, setLvl] = useState(0)
  const best = useKeys((s) => s.songs)
  const list = KEYS_SONGS.filter((s) => !lvl || s.level === lvl)
  return (
    <Screen>
      <TopBar title="Songs" onBack={() => nav(KEYS_BASE)} />
      <Reveal>
        <p className="mt-2 max-w-[72ch] text-body text-fg-2">Every piece shows its score. <b className="font-semibold text-fg">Listen</b> first, then switch to <b className="font-semibold text-fg">Wait mode</b>: the music waits until you press the right key.</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by level">
          {([[0, 'All'], [1, 'Level 1 · first tunes'], [2, 'Level 2 · both hands ready'], [3, 'Level 3 · classics']] as [number, string][]).map(([v, l]) => (
            <Chip key={v} selected={lvl === v} onClick={() => setLvl(v)}>{l}</Chip>
          ))}
        </div>
      </Reveal>
      <Stagger className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-4" step={0.04}>
        {list.map((s) => (
          <Card key={s.id} interactive onClick={() => nav(`${KEYS_BASE}/songs/${s.id}`)} className="h-full" aria-label={s.title}>
            <div className="flex items-center justify-between"><Level n={s.level} />{best[s.id] ? <Stars value={best[s.id]} size={16} /> : null}</div>
            <h3 className="mt-3 text-body font-semibold">{s.title}</h3>
            <p className="text-meta text-fg-2">{s.composer}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="surface-2 rounded-xs px-2 py-0.5 text-micro text-fg-2">{s.key}</span>
              <span className="surface-2 rounded-xs px-2 py-0.5 font-mono text-micro text-fg-2">{s.time.join('/')}</span>
              <span className="surface-2 rounded-xs px-2 py-0.5 font-mono text-micro text-fg-2">{s.bpm} BPM</span>
            </div>
          </Card>
        ))}
      </Stagger>
    </Screen>
  )
}

type Mode = 'idle' | 'listen' | 'wait' | 'finished'

export function SongPlayer() {
  const { id } = useParams()
  const nav = useNavigate()
  const song = id ? getKeysSong(id) : undefined
  if (!song) {
    return (
      <Screen><TopBar title="Song" onBack={() => nav(`${KEYS_BASE}/songs`)} />
        <EmptyState icon={<Music />} title="Song not found" action={<Button variant="surface" onClick={() => nav(`${KEYS_BASE}/songs`)}>All songs</Button>} />
      </Screen>
    )
  }
  return <Player key={song.id} songId={song.id} />
}

function Player({ songId }: { songId: string }) {
  const song = getKeysSong(songId)!
  const nav = useNavigate()
  const input = useKeyInput()
  const kb = useRef<KeyboardHandle>(null)
  const labels = useKeys((s) => s.labels)
  const best = useKeys((s) => s.songs[song.id])
  const completeSong = useKeys((s) => s.completeSong)

  const items = useMemo(() => parseSeq(song.notes), [song])
  const info = useMemo(() => barInfo(items, song.time, song.pickup), [items, song])
  const midis = useMemo(() => items.filter((i) => i.m != null).map((i) => i.m as number), [items])
  const range = useMemo(() => rangeFor(midis, 24), [midis])
  const [mode, setMode] = useState<Mode>('idle')
  const [cur, setCur] = useState(-1)
  const [doneUpTo, setDoneUpTo] = useState(0)
  const [pct, setPct] = useState(100)
  const [withChords, setWithChords] = useState(!!song.chords)
  const [anyOct, setAnyOct] = useState(false)
  const [miss, setMiss] = useState(0)
  const [stars, setStars] = useState(0)
  const [status, setStatus] = useState<{ tone: 'plain' | 'bad' | 'ok'; text: string }>({ tone: 'plain', text: 'Press Listen to hear it, or Wait mode to play it yourself.' })
  const stop = useRef<(() => void) | null>(null)
  const bpm = Math.round((song.bpm * pct) / 100)

  const halt = () => { stop.current?.(); stop.current = null; kb.current?.setHint([]); setCur(-1) }
  useEffect(() => () => { halt(); stopAll() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { kb.current?.centerOn(midis[0] ?? 60) }, [midis])

  const listen = () => {
    halt()
    setMode('listen'); setDoneUpTo(0)
    setStatus({ tone: 'plain', text: 'Listening… watch the lit note move.' })
    const spb = 60 / bpm
    const blen = (song.time[0] * 4) / song.time[1]
    let t = 0
    const ev: Parameters<typeof scheduleNotes>[0] = []
    items.forEach((it, i) => {
      ev.push({ m: it.m != null ? [it.m] : [], at: t, dur: Math.max(0.12, it.d * spb * 0.92), gain: 0.6, i })
      if (withChords && song.chords && info[i].start && song.chords[info[i].bar]) {
        const parts = song.chords[info[i].bar].split(' ')
        parts.forEach((c, k) => {
          const ns = chordMidis(c, 48)
          if (ns) ev.push({ m: ns, at: t + (k * blen * spb) / parts.length, dur: ((blen * spb) / parts.length) * 0.95, gain: 0.16 })
        })
      }
      t += it.d * spb
    })
    stop.current = scheduleNotes(ev, {
      on: (e) => { if (e.i != null) { setCur(e.i); setDoneUpTo(e.i); e.m.forEach((n) => kb.current?.show(n, true)) } },
      off: (e) => { if (e.i != null) e.m.forEach((n) => kb.current?.show(n, false)) },
      end: () => { setMode('idle'); setCur(-1); setDoneUpTo(items.length); setStatus({ tone: 'plain', text: 'Your turn: try Wait mode.' }) },
      endAt: t,
    })
  }

  const nextNote = (from: number) => { let i = from; while (i < items.length && items[i].m == null) i++; return i }
  const showWait = (i: number) => {
    const it = items[i]
    setCur(i); setDoneUpTo(i)
    kb.current?.setHint([it.m as number])
    const idx = midis.length - items.slice(i).filter((x) => x.m != null).length + 1
    setStatus({ tone: 'plain', text: `Note ${idx} of ${midis.length}: play ${pretty(it.n)} (${sargamOf(it.m as number)})` })
  }
  const wait = () => {
    halt()
    setMode('wait'); setMiss(0); setStars(0)
    showWait(nextNote(0))
  }
  const stopAllPlayback = () => { halt(); setMode('idle'); setDoneUpTo(0); setStatus({ tone: 'plain', text: 'Stopped.' }) }

  useOnKey(input, (m) => {
    if (mode !== 'wait' || cur < 0) return
    const it = items[cur]
    const t = it.m as number
    const ok = anyOct ? mod12(t - m) === 0 : t === m
    if (ok) {
      kb.current?.flash(m, 'good')
      const n = nextNote(cur + 1)
      if (n >= items.length) {
        const s = miss === 0 ? 3 : miss <= 4 ? 2 : 1
        kb.current?.setHint([]); setCur(-1); setDoneUpTo(items.length); setMode('finished'); setStars(s)
        completeSong(song.id, s)
        setStatus({ tone: 'ok', text: `You played ${song.title}!` })
      } else showWait(n)
    } else {
      setMiss((x) => x + 1)
      kb.current?.flash(m, 'bad')
      setStatus({ tone: 'bad', text: `That was ${pretty(pcName(m))}. Look for ${pretty(it.n)}.` })
    }
  })

  const sheet = (
    <Card className="p-3 md:p-4">
      <Staff items={items} clef="treble" time={song.time} pickup={song.pickup} labels={labels === 'none' ? 'none' : song.labels === 'sargam' ? 'sargam' : labels} chords={song.chords} noteW={36} cur={cur} doneUpTo={doneUpTo} follow label={`Score of ${song.title}`} />
    </Card>
  )

  const main = (
    <div className="space-y-4">
      <Reveal>{sheet}</Reveal>
      <Reveal delay={0.04}>
        <Card className="[&>:last-child]:space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-section font-semibold"><KeyboardIcon className="size-5 text-fg-2" aria-hidden />Keyboard</h2>
            <LabelSwitch className="w-56 max-w-[60%]" />
          </div>
          <PlayKeyboard ref={kb} input={input} labels={labels} lo={range.lo} hi={range.hi} initialHint={[midis[0] ?? 60]} />
        </Card>
      </Reveal>
    </div>
  )

  const aside = (
    <>
      <Card variant="hero" className="[&>:last-child]:space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Button icon={<Headphones />} onClick={listen} variant={mode === 'listen' ? 'surface' : 'accent'}>Listen</Button>
          <Button icon={<Music />} variant={mode === 'wait' ? 'accent' : 'surface'} onClick={wait}>Wait mode</Button>
        </div>
        <Button full size="sm" variant="surface" icon={<Square />} onClick={stopAllPlayback}>Stop</Button>
        <div>
          <div className="flex items-center justify-between text-meta text-fg-2">
            <span>Tempo</span><span className="font-mono tabular-nums text-fg">{bpm} BPM</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" aria-label="Slower" onClick={() => setPct((p) => Math.max(40, p - 5))} className="surface-2 interactive inline-flex size-9 items-center justify-center rounded-full"><Minus className="size-4" /></button>
            <input type="range" min={40} max={150} step={5} value={pct} onChange={(e) => setPct(+e.target.value)} className="flex-1 accent-[var(--color-violet)]" aria-label="Tempo percentage" />
            <button type="button" aria-label="Faster" onClick={() => setPct((p) => Math.min(150, p + 5))} className="surface-2 interactive inline-flex size-9 items-center justify-center rounded-full"><Plus className="size-4" /></button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {song.chords && <Chip selected={withChords} onClick={() => setWithChords((v) => !v)}>Chords in Listen</Chip>}
          <Chip selected={anyOct} onClick={() => setAnyOct((v) => !v)}>Any octave</Chip>
        </div>
        <p className={cn('min-h-10 text-body font-medium', status.tone === 'bad' ? 'text-off' : status.tone === 'ok' ? 'text-ok' : 'text-fg-2')} aria-live="polite">{status.text}</p>
        {mode === 'finished' && (
          <div className="flex items-center gap-3">
            <Stars value={stars} />
            <span className="font-mono text-meta tabular-nums text-fg-2">{miss} wrong {miss === 1 ? 'key' : 'keys'}</span>
            <Button size="sm" icon={<RotateCcw />} onClick={wait}>Again</Button>
          </div>
        )}
      </Card>
      <Card>
        <p className="text-micro font-semibold uppercase text-fg-2">Tip</p>
        <p className="mt-1 text-body text-fg-2">{song.tip}</p>
      </Card>
    </>
  )

  return (
    <Screen>
      <TopBar title={song.title} onBack={() => nav(`${KEYS_BASE}/songs`)} />
      <Reveal>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Level n={song.level} />
          <span className="text-meta text-fg-2">{song.composer}</span>
          <span className="surface-2 rounded-xs px-2 py-0.5 text-micro text-fg-2">{song.key}</span>
          <span className="surface-2 rounded-xs px-2 py-0.5 font-mono text-micro text-fg-2">{song.time.join('/')}</span>
          {song.pickup ? <span className="surface-2 rounded-xs px-2 py-0.5 text-micro text-fg-2">starts with a pickup</span> : null}
          {best ? <Stars value={best} size={16} /> : null}
        </div>
      </Reveal>
      <TwoPane main={main} aside={aside} />
    </Screen>
  )
}
