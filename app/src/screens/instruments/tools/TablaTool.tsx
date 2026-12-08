import { useEffect, useMemo, useRef, useState } from 'react'
import { Minus, Play, Plus, Square } from 'lucide-react'
import { Button, Chip, ConsolePanel, IconButton, Led, LedReadout, SegmentedControl, cn } from '@/ui'
import { resumeAudio } from '@/audio'
import { createTalaScheduler, type TalaScheduler } from '@/audio/indian/scheduler'
import { TALAS, TEMPO_MAX, TEMPO_MIN, getTala, layaName, matraMark, vibhagOf, vibhagStarts } from '@/audio/indian/talas'
import { SA_CHOICES } from '@/audio/indian/theory'
import { Label, Split, ToolShell } from '../shared'
import { useSa, useIndianStore } from '../indianStore'
import { RangeRow, SaPicker } from '../indianUi'

const CX = 160, CY = 160, R = 112

export default function TablaTool() {
  const { saPc, saHz } = useSa()
  const setSaPc = useIndianStore((s) => s.setSaPc)
  const [talaId, setTalaId] = useState('teentaal')
  const [tempo, setTempo] = useState(90)
  const [mult, setMult] = useState<1 | 2 | 4>(1)
  const [volume, setVolume] = useState(0.8)
  const [on, setOn] = useState(false)
  const [cur, setCur] = useState(-1)
  const tala = getTala(talaId)
  const eng = useRef<TalaScheduler | null>(null)
  const curSetter = useRef(setCur)
  curSetter.current = setCur

  if (!eng.current) eng.current = createTalaScheduler({ tala, tempo, mult, saHz, volume }, (i) => curSetter.current(i))
  useEffect(() => { eng.current?.set({ tala, tempo, mult, saHz, volume }) }, [tala, tempo, mult, saHz, volume])
  useEffect(() => { if (!on) setCur(-1) }, [on])
  useEffect(() => () => eng.current?.stop(), [])

  const toggle = async () => {
    if (on) { eng.current!.stop(); setOn(false); return }
    await resumeAudio()
    setCur(-1)
    eng.current!.start()
    setOn(true)
  }
  const pickTala = (id: string) => { setTalaId(id); setCur(-1) }
  const clamp = (n: number) => Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, Math.round(n)))

  const N = tala.matras
  const pts = useMemo(() => Array.from({ length: N }, (_, i) => {
    const a = (-90 + (i * 360) / N) * (Math.PI / 180)
    return { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a), a, i }
  }), [N])
  const rr = Math.max(11, Math.min(19, ((2 * Math.PI * R) / N) * 0.36))
  const starts = vibhagStarts(tala)
  const eff = tempo * mult
  const laya = layaName(eff)
  const shown = cur >= 0 ? cur : 0
  const bolNow = tala.theka[shown]

  return (
    <ToolShell title="Tabla" lead="Play a tala's theka at any tempo, tuned to your Sa. Watch the cycle on the wheel: X is sam, 0 is khali.">
      <Split
        left={
          <ConsolePanel>
            <div className="flex items-center justify-between">
              <span className="text-micro uppercase text-white/60">{tala.name} · {tala.matras} matras · {tala.vibhags.join(' + ')}</span>
              <Led on={on} label="Playing" color="amber" />
            </div>
            <div className="mx-auto mt-3 w-full max-w-[420px]">
              <svg viewBox="0 0 320 320" className="w-full" role="img" aria-label={`Tala wheel, ${tala.name}, matra ${shown + 1} of ${N}`}>
                {starts.map((s, k) => {
                  if (k === 0) return null
                  const a = (-90 + ((s - 1 - 0.5) * 360) / N) * (Math.PI / 180)
                  return <line key={s} x1={CX + (R - 34) * Math.cos(a)} y1={CY + (R - 34) * Math.sin(a)} x2={CX + (R + 26) * Math.cos(a)} y2={CY + (R + 26) * Math.sin(a)} stroke="rgb(255 255 255 / 0.22)" strokeWidth={1.5} strokeDasharray="3 4" />
                })}
                <circle cx={CX} cy={CY} r={R} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth={1} />
                {pts.map((p) => {
                  const m = matraMark(tala, p.i + 1)
                  const active = p.i === cur
                  const isSam = p.i + 1 === tala.sam
                  const mx = CX + (R + rr + 12) * Math.cos(p.a)
                  const my = CY + (R + rr + 12) * Math.sin(p.a)
                  return (
                    <g key={p.i}>
                      <circle
                        cx={p.x} cy={p.y} r={rr}
                        fill={active ? 'var(--color-flare)' : 'rgb(255 255 255 / 0.07)'}
                        stroke={isSam ? 'var(--color-flare)' : 'rgb(255 255 255 / 0.28)'}
                        strokeWidth={isSam ? 2 : 1}
                        style={{ transition: 'fill 90ms linear', filter: active ? 'drop-shadow(0 0 8px var(--color-flare))' : undefined }}
                      />
                      <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={rr > 14 ? 12 : 10} fontWeight={600} fill={active ? 'var(--color-on-accent)' : 'rgb(255 255 255 / 0.85)'} className="font-mono">{p.i + 1}</text>
                      {m && <text x={mx} y={my + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill={m === 'X' ? 'var(--color-flare)' : 'var(--color-led-amber)'} className="font-mono">{m}</text>}
                    </g>
                  )
                })}
                <text x={CX} y={CY - 2} textAnchor="middle" fontSize={bolNow.length > 6 ? 22 : 30} fontWeight={700} fill="white">{cur >= 0 ? bolNow : tala.name}</text>
                <text x={CX} y={CY + 22} textAnchor="middle" fontSize={11} fill="rgb(255 255 255 / 0.6)" className="uppercase">
                  {cur >= 0 ? `matra ${cur + 1} · section ${vibhagOf(tala, cur + 1) + 1}${cur + 1 === tala.sam ? ' · sam' : tala.khali.includes(cur + 1) ? ' · khali' : ''}` : 'ready'}
                </text>
              </svg>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <LedReadout value={String(tempo).padStart(3, '0')} unit="/min" />
              <span className="whitespace-nowrap rounded-full border border-white/15 px-3 py-1 text-meta text-white/80">{laya} · {eff}/min</span>
            </div>
            <Button className="mt-5" full size="lg" variant="accent" icon={on ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => void toggle()}>
              {on ? 'Stop' : 'Start'}
            </Button>
          </ConsolePanel>
        }
        right={
          <div className="space-y-6">
            <div>
              <Label>Tala</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Tala">
                {TALAS.map((t) => <Chip key={t.id} selected={t.id === talaId} onClick={() => pickTala(t.id)}>{t.name} {t.matras}</Chip>)}
              </div>
              <p className="mt-2 max-w-[52ch] text-meta text-fg-2">{tala.note}</p>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <IconButton icon={<Minus />} aria-label="Slower" onClick={() => setTempo((t) => clamp(t - 5))} />
                <div className="min-w-0 flex-1">
                  <RangeRow id="tala-tempo" label="Tempo (matras per minute)" value={tempo} min={TEMPO_MIN} max={TEMPO_MAX} onChange={(v) => setTempo(clamp(v))} text={`${tempo} · ${layaName(tempo)}`} />
                </div>
                <IconButton icon={<Plus />} aria-label="Faster" onClick={() => setTempo((t) => clamp(t + 5))} />
              </div>
              <p className="text-meta text-fg-2">Vilambit is slow (under 70), madhya medium (70 to 200), drut fast (over 200).</p>
            </div>
            <div>
              <Label>Laya (speed multiplier)</Label>
              <SegmentedControl<'1' | '2' | '4'>
                aria-label="Laya multiplier"
                value={String(mult) as '1' | '2' | '4'}
                onChange={(v) => setMult(+v as 1 | 2 | 4)}
                options={[{ value: '1', label: '1x' }, { value: '2', label: '2x dugun' }, { value: '4', label: '4x chaugun' }]}
              />
            </div>
            <SaPicker saPc={saPc} onChange={setSaPc} label={`Tune the dayan to Sa = ${SA_CHOICES[saPc]}`} />
            <RangeRow id="tala-vol" label="Volume" value={Math.round(volume * 100)} min={0} max={100} onChange={(v) => setVolume(v / 100)} text={`${Math.round(volume * 100)}%`} />
          </div>
        }
      />
      <div className="mt-8">
        <Label>Theka (bols)</Label>
        <div className="flex flex-wrap gap-2" role="list" aria-label={`${tala.name} theka`}>
          {starts.map((s, k) => (
            <div key={s} role="listitem" className="surface-2 flex rounded-lg border border-line px-1 py-1">
              {tala.theka.slice(s - 1, s - 1 + tala.vibhags[k]).map((b, j) => {
                const m = s + j
                const mark = matraMark(tala, m)
                return (
                  <span key={m} className={cn('flex min-w-11 flex-col items-center rounded-md px-1.5 py-1 text-center transition-colors', m - 1 === cur ? 'bg-accent text-on-accent' : 'text-fg')}>
                    <span className="text-meta font-semibold">{b}</span>
                    <span className="font-mono text-micro opacity-70">{m}{mark ? ` ${mark}` : ''}</span>
                  </span>
                )
              })}
            </div>
          ))}
        </div>
        <p className="mt-3 max-w-[64ch] text-meta text-fg-2">Each box is a vibhag (section). X is sam, the first beat. 0 is khali, an empty wave where the sound is lighter. 2, 3 and 4 are the other claps. At dugun and chaugun the same cycle plays twice or four times as fast.</p>
      </div>
    </ToolShell>
  )
}
