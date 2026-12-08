import { useEffect, useRef, useState } from 'react'
import { Play, Square } from 'lucide-react'
import { Button, Chip, ConsolePanel, Knob, LCD, Led } from '@/ui'
import { getAudioContext, getMasterGain, resumeAudio } from '@/audio'
import { SHRUTI_MODES, shrutiVoices, startShrutiBox, type ReedDrone, type ShrutiMode } from '@/audio/indian/synth'
import { SA_CHOICES } from '@/audio/indian/theory'
import { Label, Split, ToolShell } from '../shared'
import { useSa } from '../indianStore'
import { SaControls } from '../indianUi'

export default function ShrutiBoxTool() {
  const { saPc, saHz, intonation } = useSa()
  const [mode, setMode] = useState<ShrutiMode>('sapa')
  const [volume, setVolume] = useState(0.7)
  const [blend, setBlend] = useState(0.6)
  const [on, setOn] = useState(false)
  const box = useRef<ReedDrone | null>(null)
  const live = useRef({ volume, blend })
  live.current = { volume, blend }

  // (re)build the reeds whenever the tuning changes while running
  useEffect(() => {
    if (!on) return
    box.current = startShrutiBox(getAudioContext(), getMasterGain(), { saHz, mode, intonation, volume: live.current.volume, blend: live.current.blend })
    return () => { box.current?.stop(); box.current = null }
  }, [on, saHz, mode, intonation])
  useEffect(() => { box.current?.setVolume(volume) }, [volume])
  useEffect(() => { box.current?.setBlend(blend) }, [blend])

  const toggle = async () => {
    if (!on) await resumeAudio()
    setOn((v) => !v)
  }
  const voices = shrutiVoices(mode, intonation)
  const info = SHRUTI_MODES.find((m) => m.id === mode)!

  return (
    <ToolShell title="Shruti box" lead="A steady reed drone for riyaz. Pick the second reed, set your Sa, then start.">
      <Split
        left={
          <ConsolePanel>
            <div className="flex items-center justify-between">
              <span className="text-micro uppercase text-white/60">Shruti box · {info.label}</span>
              <Led on={on} label="Playing" color="amber" />
            </div>
            <LCD className="mt-3" caption="Sa" value={SA_CHOICES[saPc]} subs={[`${saHz.toFixed(1)} Hz`, info.label, intonation === 'just' ? 'just' : 'equal']} />
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="list" aria-label="Reeds">
              {voices.map((v, i) => (
                <span key={i} role="listitem" className="flex h-14 flex-col items-center justify-center rounded-md bg-black/40 text-center shadow-inset">
                  <span className="text-meta font-semibold text-white/90">{v.name}</span>
                  <span className="font-mono text-micro text-white/60">{(saHz * v.ratio).toFixed(1)} Hz</span>
                </span>
              ))}
            </div>
            <div className="mt-6 flex items-end justify-around">
              <Knob value={Math.round(blend * 100)} onChange={(v) => setBlend(v / 100)} min={0} max={100} step={1} size={96} label="Reed blend" valueText={blend < 0.34 ? 'Soft' : blend > 0.67 ? 'Bright reed' : 'Balanced'} />
              <Knob value={Math.round(volume * 100)} onChange={(v) => setVolume(v / 100)} min={0} max={100} step={1} size={96} label="Volume" valueText={`${Math.round(volume * 100)}%`} />
            </div>
            <Button className="mt-6" full size="lg" variant="accent" icon={on ? <Square className="fill-current" /> : <Play className="fill-current" />} onClick={() => void toggle()}>
              {on ? 'Stop' : 'Start'}
            </Button>
          </ConsolePanel>
        }
        right={
          <div className="space-y-6">
            <div>
              <Label>Second reed</Label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Drone type">
                {SHRUTI_MODES.map((m) => <Chip key={m.id} selected={m.id === mode} onClick={() => setMode(m.id)}>{m.label}</Chip>)}
              </div>
              <p className="mt-2 max-w-[52ch] text-meta text-fg-2">{info.note}</p>
            </div>
            <SaControls />
          </div>
        }
      />
    </ToolShell>
  )
}
