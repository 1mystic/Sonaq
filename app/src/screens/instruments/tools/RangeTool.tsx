import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mic, RotateCcw, Save, Square } from 'lucide-react'
import { Button, Card, ConsoleButton, ConsolePanel, KeyboardViz, LCD, Led, LedReadout, ProgressBar, RegisterMapViz, Reveal, Screen, TopBar, useToast } from '@/ui'
import { midiToNote, resumeAudio, usePitch } from '@/audio'
import { comfortableFromRange, estimateVoiceType } from '@/engine'
import { useUser } from '@/store'

const STABLE_MS = 400
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export default function RangeTool() {
  const nav = useNavigate()
  const { toast } = useToast()
  const patch = useUser((s) => s.patch)
  const [on, setOn] = useState(false)
  const { frame, error } = usePitch(on)
  const [low, setLow] = useState<number | null>(null)
  const [high, setHigh] = useState<number | null>(null)
  const [hold, setHold] = useState(0)
  const cand = useRef<{ midi: number; since: number } | null>(null)

  useEffect(() => {
    if (!on) { cand.current = null; setHold(0); return }
    if (!frame || frame.midi == null) { cand.current = null; setHold(0); return }
    const r = Math.round(frame.midi)
    const c = cand.current
    if (!c || c.midi !== r) { cand.current = { midi: r, since: frame.t }; setHold(0); return }
    const held = frame.t - c.since
    setHold(Math.min(1, held / STABLE_MS))
    if (held >= STABLE_MS) {
      setLow((l) => (l == null || r < l ? r : l))
      setHigh((h) => (h == null || r > h ? r : h))
    }
  }, [frame, on])

  const have = low != null && high != null
  const lowN = have ? midiToNote(low) : null
  const highN = have ? midiToNote(high) : null
  const span = have ? high - low : 0
  const voice = lowN && highN ? estimateVoiceType(lowN, highN) : 'unknown'
  const kb = useMemo(() => {
    if (!have) return null
    let a = low - 2
    let b = high + 2
    if (b - a < 12) b = a + 12
    return { from: midiToNote(a), to: midiToNote(b), hl: Array.from({ length: high - low + 1 }, (_, i) => midiToNote(low + i)) }
  }, [have, low, high])

  const toggle = async () => {
    if (!on) await resumeAudio()
    setOn((v) => !v)
  }
  const reset = () => { setLow(null); setHigh(null); setHold(0); cand.current = null }
  const save = () => {
    if (!lowN || !highN) return
    const range = { low: lowN, high: highN }
    patch({ range, comfortable: comfortableFromRange(range), voiceType: voice })
    toast('Range saved to your profile', 'ok')
  }
  const current = frame?.midi != null && on ? midiToNote(Math.round(frame.midi)) : '---'

  return (
    <Screen>
      <TopBar title="Range" onBack={() => nav('/instruments')} />
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div>
      <Reveal><ConsolePanel className="mt-4">
        <LCD
          caption="Your range"
          value={have ? `${lowN}-${highN}` : '--'}
          subs={[`${span} semitones`, voice === 'unknown' ? 'Voice: ?' : `Est. ${cap(voice)}`]}
        />
        <div className="mt-5 flex items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-micro uppercase text-fg-2">Now singing</p>
            <LedReadout value={current} />
          </div>
          <div className="flex flex-1 flex-col items-end gap-2">
            <span className="flex items-center gap-2 text-micro uppercase text-fg-2">
              <Led on={hold >= 1} label="Note registered" />
              {hold >= 1 ? 'Registered' : on ? 'Hold a note' : 'Idle'}
            </span>
            <ProgressBar className="max-w-[160px]" value={hold} label="Hold to register" />
          </div>
        </div>
        <div className="mt-6 flex items-end justify-around">
          <ConsoleButton icon={on ? <Square /> : <Mic />} label={on ? 'Stop' : 'Listen'} active={on} onClick={() => void toggle()} />
          <ConsoleButton icon={<RotateCcw />} label="Reset" onClick={reset} disabled={!have} />
          <ConsoleButton icon={<Save />} label="Save" onClick={save} disabled={!have || span < 5} />
        </div>
        {error && <p className="mt-4 text-center text-meta text-off" role="alert">{error}</p>}
      </ConsolePanel></Reveal>

      <p className="mt-4 text-meta text-fg-2">Slide down to your lowest comfortable note and hold it for half a second, then do the same at the top. Never push or strain.</p>
      </div>
      <div>
      {kb && (
        <Reveal className="mt-8 lg:mt-4">
          <h2 className="mb-4 text-section font-semibold">Found range</h2>
          <Card><KeyboardViz from={kb.from} to={kb.to} highlight={kb.hl} /></Card>
        </Reveal>
      )}
      <Reveal className="mt-8 lg:mt-8">
        <h2 className="mb-4 text-section font-semibold">Registers{voice !== 'unknown' ? ` · ${cap(voice)}` : ''}</h2>
        <RegisterMapViz voiceType={voice} />
      </Reveal>
      </div>
      </div>
      <Button className="mt-8 lg:max-w-[360px]" full size="lg" variant="accent" icon={<Save />} disabled={!have || span < 5} onClick={save}>Save to profile</Button>
    </Screen>
  )
}
