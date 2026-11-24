import { useNavigate } from 'react-router-dom'
import { CARD_HOVER } from '../core/fx'
import { AudioWaveform, Mic, Timer, Ruler } from 'lucide-react'
import { ConsoleButton, ConsolePanel, Led, Reveal, Screen, Stagger, TopBar, cn } from '@/ui'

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
      <Reveal><ConsolePanel className="mt-4 lg:max-w-[560px]">
        <div className="mb-5 flex items-center justify-between">
          <span className="text-micro uppercase text-fg-2">Resona console</span>
          <Led on label="Power" />
        </div>
        <div className="grid grid-cols-4 gap-2">
          {TOOLS.map((t) => (
            <ConsoleButton key={t.to} icon={t.icon} label={t.label} onClick={() => nav(t.to)} className="w-full" />
          ))}
        </div>
      </ConsolePanel></Reveal>
      <Stagger className="mt-8 grid gap-2 md:grid-cols-2 md:gap-4" itemClassName="h-full">
        {TOOLS.map((t) => (
          <div key={t.to} className="h-full">
            <button type="button" onClick={() => nav(t.to)} className={cn('surface-1 flex h-full w-full items-center gap-4 rounded-lg border border-transparent p-4 text-left', CARD_HOVER)}>
              <span className="surface-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{t.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{t.label}</span>
                <span className="block text-meta text-fg-2">{t.desc}</span>
              </span>
            </button>
          </div>
        ))}
      </Stagger>
    </Screen>
  )
}
