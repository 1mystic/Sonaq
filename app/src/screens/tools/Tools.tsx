import { useNavigate } from 'react-router-dom'
import { AudioWaveform, Mic, Timer, Ruler } from 'lucide-react'
import { ConsoleButton, ConsolePanel, Led, Screen, TopBar } from '@/ui'

const TOOLS = [
  { to: '/tools/tuner', label: 'Tuner', icon: <AudioWaveform />, desc: 'See the note you are singing and how many cents sharp or flat.' },
  { to: '/tools/metronome', label: 'Metronome', icon: <Timer />, desc: 'Steady click with time signatures, subdivisions and tap tempo.' },
  { to: '/tools/range', label: 'Range', icon: <Ruler />, desc: 'Find your lowest and highest notes and estimate your voice type.' },
  { to: '/tools/recorder', label: 'Recorder', icon: <Mic />, desc: 'Record takes, watch the pitch, and listen back.' },
]

export default function Tools() {
  const nav = useNavigate()
  return (
    <Screen>
      <TopBar title="Tools" onBack={() => nav(-1)} />
      <ConsolePanel className="mt-4">
        <div className="mb-5 flex items-center justify-between">
          <span className="text-micro uppercase text-fg-2">Resona console</span>
          <Led on label="Power" />
        </div>
        <div className="grid grid-cols-4 gap-2">
          {TOOLS.map((t) => (
            <ConsoleButton key={t.to} icon={t.icon} label={t.label} onClick={() => nav(t.to)} className="w-full" />
          ))}
        </div>
      </ConsolePanel>
      <ul className="mt-8 flex flex-col gap-2">
        {TOOLS.map((t) => (
          <li key={t.to}>
            <button type="button" onClick={() => nav(t.to)} className="surface-1 flex w-full items-center gap-4 rounded-lg p-4 text-left active:scale-[0.99]">
              <span className="surface-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{t.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{t.label}</span>
                <span className="block text-meta text-fg-2">{t.desc}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
