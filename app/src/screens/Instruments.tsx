import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Piano } from 'lucide-react'
import { ConsolePanel, Knob, LCD, Led, Reveal, Screen, TopBar, Button } from '@/ui'

export default function Instruments() {
  const nav = useNavigate()
  const [v, setV] = useState(30)
  return (
    <Screen width="focus">
      <TopBar title="Instruments" onBack={() => nav(-1)} />
      <Reveal className="mt-6">
        <ConsolePanel className="flex flex-col items-center gap-5">
          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-2 text-micro uppercase text-fg-2"><Piano className="size-4" aria-hidden /> Synth &amp; Keys</span>
            <span className="flex items-center gap-2 text-micro uppercase text-fg-2">Standby <Led color="amber" on /></span>
          </div>
          <LCD className="w-full" caption="Coming soon: Synth & Keys" value="SOON" subs={['Keys', 'Synth', 'Theory']} />
          <Knob value={v} onChange={setV} label="Anticipation" valueText={`${Math.round(v)}%`} size={128} />
        </ConsolePanel>
        <h2 className="mt-8 text-title font-bold">Instrument lessons are on the way</h2>
        <p className="mt-2 text-body text-fg-2">
          Soon you will be able to learn keys and synth sounds alongside your voice training. For now, your session and tracks keep growing your ear.
        </p>
        <Button className="mt-6" variant="surface" onClick={() => nav('/practice')}>Browse practice</Button>
      </Reveal>
    </Screen>
  )
}
