import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Square } from 'lucide-react'
import { playNote, resumeAudio, useMetronome } from '@/audio'
import { Button, KeyboardViz, cn } from '@/ui'
import { INTERVALS, THAATS, mod12, parseSeq, pcName, pretty, sargamOf, toMidi } from '@/content/keys'
import type { KeysVisual } from '@/content/keys'
import { scheduleNotes } from './Drills'
import { Staff } from './Staff'
import { useKeys } from './store'

const frame = 'surface-1 rounded-xl p-4'
const ARP = (notes: number[]) => notes.map((m, i) => ({ m: [m], at: i * 0.14, dur: 1.2 }))

/** Plays a list of notes and reports the playing index; stop() to cancel. */
function usePlayer() {
  const stop = useRef<(() => void) | null>(null)
  const [playing, setPlaying] = useState(false)
  const [cur, setCur] = useState(-1)
  useEffect(() => () => { stop.current?.() }, [])
  const halt = () => { stop.current?.(); stop.current = null; setPlaying(false); setCur(-1) }
  const run = (events: Parameters<typeof scheduleNotes>[0], opts?: { highlight?: boolean }) => {
    halt()
    setPlaying(true)
    stop.current = scheduleNotes(events, {
      on: (e) => { if (opts?.highlight !== false && e.i != null) setCur(e.i) },
      end: () => { setPlaying(false); setCur(-1) },
    })
  }
  return { playing, cur, run, halt }
}

/* ---------- fingers ---------- */
function Hands() {
  const F = [
    { x: 14, y: 92, h: 46, w: 24, n: 1, r: -28 }, { x: 46, y: 30, h: 94, w: 24, n: 2 }, { x: 76, y: 18, h: 106, w: 25, n: 3 },
    { x: 107, y: 28, h: 96, w: 24, n: 4 }, { x: 136, y: 52, h: 72, w: 22, n: 5 },
  ]
  const hand = (ox: number, mirror: boolean, label: string) => (
    <g key={label}>
      <g transform={`translate(${ox},0)${mirror ? ' translate(170,0) scale(-1,1)' : ''}`}>
        <rect x={38} y={104} width={126} height={86} rx={34} className="fill-violet/10 stroke-violet" strokeWidth={2} />
        {F.map((f) => <rect key={f.n} x={f.x} y={f.y} width={f.w} height={f.h} rx={12} className="fill-violet/10 stroke-violet" strokeWidth={2} transform={f.r ? `rotate(${f.r} ${f.x + 12} ${f.y + f.h})` : undefined} />)}
        {F.map((f) => {
          const cx = f.r ? f.x - 10 : f.x + f.w / 2, cy = f.r ? f.y + 14 : f.y + 16
          return (
            <g key={'n' + f.n}>
              <circle cx={cx} cy={cy} r={11} className="fill-violet" />
              <text x={cx} y={cy + 5} textAnchor="middle" fontWeight={800} fontSize={14} className="fill-on-accent" transform={mirror ? `translate(${2 * cx},0) scale(-1,1)` : undefined}>{f.n}</text>
            </g>
          )
        })}
      </g>
      <text x={ox + 90} y={214} textAnchor="middle" fontWeight={700} fontSize={14} className="fill-fg-2">{label}</text>
    </g>
  )
  return (
    <svg viewBox="0 0 420 224" className="mx-auto w-full max-w-[420px]" role="img" aria-label="Finger numbers: thumb 1 to little finger 5 on both hands">
      {hand(10, true, 'Left hand')}{hand(225, false, 'Right hand')}
    </svg>
  )
}

/* ---------- circle of fifths ---------- */
function Circle() {
  const maj = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯/G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F']
  const min = ['Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'E♭m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm']
  const sig = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯/6♭', '5♭', '4♭', '3♭', '2♭', '1♭']
  const pl = usePlayer()
  const cx = 210, cy = 210
  const pt = (r: number, a: number): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  const sector = (r1: number, r2: number, a1: number, a2: number) => {
    const [x1, y1] = pt(r2, a1), [x2, y2] = pt(r2, a2), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r1, a1)
    return `M${x1} ${y1} A${r2} ${r2} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${r1} ${r1} 0 0 0 ${x4} ${y4}Z`
  }
  const [sel, setSel] = useState<string | null>(null)
  const play = (pc: number, minor: boolean, id: string) => {
    setSel(id)
    pl.run(ARP([48, 52, 55].map((_, i) => 48 + pc + (minor ? [0, 3, 7][i] : [0, 4, 7][i]))), { highlight: false })
  }
  return (
    <svg viewBox="0 0 420 420" className="mx-auto w-full max-w-[420px]" role="group" aria-label="Circle of fifths. Tap a key to hear its chord.">
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i * 30 - 90) * Math.PI) / 180, a1 = a - Math.PI / 12, a2 = a + Math.PI / 12
        const pc = mod12(i * 7), mpc = mod12(pc + 9)
        const [tx, ty] = pt(170, a), [ix, iy] = pt(100, a), [sx, sy] = pt(146, a)
        const oid = 'o' + i, iid = 'i' + i
        return (
          <g key={i}>
            <g role="button" tabIndex={0} aria-label={`${maj[i]} major`} className="cursor-pointer outline-none" onClick={() => play(pc, false, oid)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') play(pc, false, oid) }}>
              <path d={sector(130, 200, a1, a2)} className={cn('stroke-line-strong transition-colors hover:fill-violet/30', sel === oid ? 'fill-violet/50' : 'fill-ink-800')} />
              <text x={tx} y={ty + 6} textAnchor="middle" fontSize={maj[i].length > 3 ? 13 : 19} fontWeight={700} className="pointer-events-none fill-fg">{maj[i]}</text>
            </g>
            <text x={sx} y={sy + 4} textAnchor="middle" fontSize={10} className="pointer-events-none fill-fg-3">{sig[i]}</text>
            <g role="button" tabIndex={0} aria-label={`${min[i]} minor`} className="cursor-pointer outline-none" onClick={() => play(mpc, true, iid)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') play(mpc, true, iid) }}>
              <path d={sector(70, 128, a1, a2)} className={cn('stroke-line-strong transition-colors hover:fill-violet/30', sel === iid ? 'fill-violet/50' : 'fill-ink-850')} />
              <text x={ix} y={iy + 5} textAnchor="middle" fontSize={13} fontWeight={600} className="pointer-events-none fill-fg-2">{min[i]}</text>
            </g>
          </g>
        )
      })}
      <circle cx={cx} cy={cy} r={64} className="fill-ink-900 stroke-line" />
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize={15} fontWeight={700} className="fill-violet">Circle</text>
      <text x={cx} y={cy + 16} textAnchor="middle" fontSize={15} fontWeight={700} className="fill-violet">of fifths</text>
    </svg>
  )
}

/* ---------- beats ---------- */
function Beats() {
  const m = useMetronome()
  const [bpm, setBpm] = useState(80)
  useEffect(() => () => m.stop(), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-4" aria-label="Beat counter">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn('flex size-12 items-center justify-center rounded-full font-mono text-section font-bold transition-all duration-100', m.running && m.beat === i ? 'bg-accent text-on-accent shadow-glow' : 'surface-2 text-fg-3', m.running && m.beat === i && i !== 0 && 'scale-90')}>{i + 1}</span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" icon={m.running ? <Square /> : <Play />} onClick={() => { if (m.running) m.stop(); else { void resumeAudio(); m.start(bpm, 4) } }}>{m.running ? 'Stop' : 'Start count'}</Button>
        <label className="flex flex-1 items-center gap-3 text-meta text-fg-2">
          Tempo
          <input type="range" min={50} max={160} value={bpm} onChange={(e) => { const v = +e.target.value; setBpm(v); m.setBpm(v) }} className="min-w-24 flex-1 accent-[var(--color-violet)]" aria-label="Tempo in BPM" />
          <span className="w-16 font-mono tabular-nums text-fg">{bpm} BPM</span>
        </label>
      </div>
    </div>
  )
}

function Tbl({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-meta">
        <thead><tr className="text-fg-3">{head.map((h, i) => <th key={i} className="whitespace-nowrap px-2 py-2 text-micro font-semibold uppercase">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-line">{r.map((c, j) => <td key={j} className="px-2 py-2 align-middle">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function PlayBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={label} className="surface-2 interactive inline-flex size-9 items-center justify-center rounded-full"><Play className="size-4 fill-current" aria-hidden /></button>
}

const NOTE_GLYPHS: [string, string, string][] = [['\u{1D15D}', 'Whole note', '4 beats'], ['\u{1D15E}', 'Half note', '2 beats'], ['\u{1D15F}', 'Quarter note', '1 beat'], ['\u{1D160}', 'Eighth note', '½ beat'], ['\u{1D161}', 'Sixteenth', '¼ beat']]
const REST_GLYPHS: [string, string, string][] = [['\u{1D13B}', 'Whole rest', 'hangs below line 4'], ['\u{1D13C}', 'Half rest', 'sits on line 3'], ['\u{1D13D}', 'Quarter rest', '1 beat silence'], ['\u{1D13E}', 'Eighth rest', '½ beat silence']]

export function LessonVisual({ v, caption }: { v: KeysVisual; caption?: string }) {
  const labelMode = useKeys((s) => s.labels)
  const pl = usePlayer()
  const items = useMemo(() => (v.type === 'staff' ? parseSeq(v.seq) : []), [v])

  let body: React.ReactNode = null
  let cap = caption
  switch (v.type) {
    case 'fingers':
      body = <Hands />; cap = 'Finger numbers are the same on both hands: thumbs are always 1.'
      break
    case 'keys': {
      const hl = v.hl.split(' ')
      body = (
        <div className="space-y-3">
          <KeyboardViz from={v.start} to={v.end} highlight={hl} labels={v.labels === 'sargam' ? 'sargam' : v.labels === 'none' ? 'none' : 'note'} onPlay={(ns) => ns.forEach((n) => playNote(n, 0.9))} height={120} />
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="surface" icon={<Play />} onClick={() => pl.run(hl.map((n, i) => ({ m: [toMidi(n) ?? 60], at: i * 0.33, dur: 0.45 })), { highlight: false })}>Hear the highlighted keys</Button>
            <span className="text-meta text-fg-2">Highlighted keys are apricot. Tap any key to play it.</span>
          </div>
        </div>
      )
      break
    }
    case 'staff': {
      const run = () => pl.run(items.map((it, i) => ({ m: it.m != null ? [it.m] : [], at: items.slice(0, i).reduce((a, b) => a + b.d, 0) * 0.6, dur: it.d * 0.55, i })))
      body = (
        <div className="space-y-3">
          <Staff items={items} clef={v.clef} time={v.time} labels={labelMode} cur={pl.cur} doneUpTo={pl.cur >= 0 ? pl.cur : 0} follow />
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="surface" icon={pl.playing ? <Square /> : <Play />} onClick={() => (pl.playing ? pl.halt() : run())}>{pl.playing ? 'Stop' : 'Play it'}</Button>
            <span className="text-meta text-fg-2">{v.clef === 'bass' ? 'Bass clef' : 'Treble clef'}{v.time ? ` · ${v.time.join('/')} time` : ''}</span>
          </div>
        </div>
      )
      break
    }
    case 'grand': {
      const tr = parseSeq(v.treble), bs = parseSeq(v.bass)
      const run = () => {
        const ev = [...tr.map((it, i) => ({ m: it.m != null ? [it.m] : [], at: tr.slice(0, i).reduce((a, b) => a + b.d, 0) * 0.52, dur: it.d * 0.5 })), ...bs.map((it, i) => ({ m: it.m != null ? [it.m] : [], at: bs.slice(0, i).reduce((a, b) => a + b.d, 0) * 0.52 + 0.0, dur: it.d * 0.5 }))]
        pl.run(ev, { highlight: false })
      }
      body = (
        <div className="space-y-3">
          <div className="flex gap-1">
            <svg width={14} viewBox="0 0 18 240" preserveAspectRatio="none" aria-hidden className="shrink-0 text-fg-3"><path d="M16 4 C4 10 12 110 2 120 C12 130 4 230 16 236" fill="none" stroke="currentColor" strokeWidth={2.4} /></svg>
            <div className="min-w-0 flex-1"><Staff items={tr} clef="treble" labels={labelMode} /><Staff items={bs} clef="bass" labels={labelMode} /></div>
          </div>
          <Button size="sm" variant="surface" icon={<Play />} onClick={run}>Play both staves</Button>
        </div>
      )
      cap = 'Grand staff: treble clef above, bass clef below, joined by a brace.'
      break
    }
    case 'beats':
      body = <Beats />
      break
    case 'values':
      body = (
        <div className="space-y-3">
          {[NOTE_GLYPHS, REST_GLYPHS].map((g, k) => (
            <div key={k} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {g.map((r) => (
                <div key={r[1]} className="surface-2 flex items-center gap-3 rounded-lg px-3 py-2">
                  <span className="w-8 text-center text-[28px] leading-none text-violet" aria-hidden>{r[0]}</span>
                  <span className="min-w-0"><b className="block truncate text-meta font-semibold">{r[1]}</b><small className="text-micro text-fg-2">{r[2]}</small></span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )
      break
    case 'dynamics':
      body = (
        <div className="space-y-3">
          <p className="text-meta text-fg-2">Tap each marking to hear a C chord at that loudness.</p>
          <div className="flex flex-wrap gap-2">
            {([['pp', 0.12], ['p', 0.22], ['mp', 0.34], ['mf', 0.46], ['f', 0.6], ['ff', 0.8]] as [string, number][]).map(([d, g]) => (
              <button key={d} type="button" onClick={() => [60, 64, 67].forEach((m) => playNote(m, 1.2, { gain: g }))} className="surface-2 interactive h-12 min-w-14 rounded-lg px-4 font-serif text-section font-bold italic">{d}</button>
            ))}
          </div>
        </div>
      )
      break
    case 'circle':
      body = <Circle />; cap = 'Outer ring: major keys and their key signatures. Inner ring: relative minors. Tap to hear.'
      break
    case 'intervals':
      body = (
        <Tbl
          head={['Interval', 'Semitones', 'From C', 'Sounds like', '']}
          rows={INTERVALS.map(([name, n, like]) => [
            <b key="a" className="font-semibold">{name}</b>,
            <span key="b" className="font-mono tabular-nums">{n}</span>,
            <span key="c" className="whitespace-nowrap">C → {pretty(pcName(60 + n))}</span>,
            <span key="d" className="text-fg-2">{like}</span>,
            <PlayBtn key="e" label={`Play ${name}`} onClick={() => pl.run([{ m: [60], at: 0, dur: 0.6 }, { m: [60 + n], at: 0.55, dur: 0.6 }, { m: [60, 60 + n], at: 1.15, dur: 0.9 }], { highlight: false })} />,
          ])}
        />
      )
      break
    case 'thaats':
      body = (
        <Tbl
          head={['Thaat', 'Notes (Sa = C)', 'Western cousin', '']}
          rows={THAATS.map(([name, iv, west]) => [
            <b key="a" className="font-semibold">{name}</b>,
            <span key="b" className="whitespace-nowrap">{iv.map((x) => sargamOf(x)).join(' ')}</span>,
            <span key="c" className="text-fg-2">{west}</span>,
            <PlayBtn key="d" label={`Play thaat ${name}`} onClick={() => pl.run([...iv, 12].map((x, i) => ({ m: [60 + x], at: i * 0.3, dur: 0.4 })), { highlight: false })} />,
          ])}
        />
      )
      cap = 'Lower case = komal (flat). Ma′ = tivra (sharp) Ma.'
      break
    case 'bendDemo':
      body = (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" icon={<Play />} onClick={() => pl.run([{ m: [64], at: 0, dur: 0.5 }, { m: [65], at: 0.3, dur: 0.15 }, { m: [66], at: 0.42, dur: 0.15 }, { m: [67], at: 0.54, dur: 0.4 }, { m: [66], at: 1.0, dur: 0.15 }, { m: [65], at: 1.12, dur: 0.15 }, { m: [64], at: 1.24, dur: 0.6 }], { highlight: false })}>Hear a meend (glide)</Button>
          <span className="text-meta text-fg-2">Ga (E) glides up to Ma′ and back, the way a pitch-bend wheel would.</span>
        </div>
      )
      cap = 'This demo steps through the in-between notes; on a real keyboard you would use the pitch-bend wheel.'
      break
    case 'styleFlow':
      body = (
        <div className="flex flex-wrap items-center gap-2 text-meta">
          {['Sync Start', 'Intro', 'Main A', 'fill', 'Main B', 'fill', 'Main A', 'Ending'].map((s, i) => (
            <span key={i} className="flex items-center gap-2">
              {i > 0 && <span className="text-fg-3" aria-hidden>→</span>}
              <span className={cn('rounded-full px-3 py-1.5 font-semibold', s === 'fill' ? 'text-fg-3' : i === 0 || i === 7 ? 'bg-accent text-on-accent' : 'surface-2')}>{s}</span>
            </span>
          ))}
        </div>
      )
      break
  }
  return (
    <figure className={frame}>
      {body}
      {cap && <figcaption className="mt-3 text-meta text-fg-2">{cap}</figcaption>}
    </figure>
  )
}
