import { useNavigate } from 'react-router-dom'
import { ArrowRight, Library, Mic, Music2 } from 'lucide-react'
import { Card, PageHeader, Reveal, Screen, Stagger } from '@/ui'
import { CARD_HOVER } from './core/fx'
import { cn } from '@/ui'

const ITEMS = [
  { to: '/archive', icon: <Library />, title: 'Voice Archive', desc: 'Every take you record, with pitch review and progress over time.' },
  { to: '/songs', icon: <Music2 />, title: 'Song Studio', desc: 'Learn the songs you love, phrase by phrase, in your own range.' },
]

/** Hub for creating: record a take, review the archive, learn a song. */
export default function Studio() {
  const nav = useNavigate()
  return (
    <Screen>
      <PageHeader title="Studio" subtitle="Record yourself, review your takes and learn songs." />
      <Reveal className="mt-4">
        <button type="button" onClick={() => nav('/archive')} className="block w-full text-left lg:max-w-[820px]">
          <Card variant="glow" className={cn('rounded-2xl border border-transparent p-5', CARD_HOVER)}>
            <div className="flex items-center gap-4">
              <span className="bg-accent text-on-accent inline-flex size-14 shrink-0 items-center justify-center rounded-full shadow-glow [&>svg]:size-6"><Mic aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-title font-bold">Record a take</h2>
                <p className="text-meta text-fg-2 mt-1">Sing, listen back and save it to your archive.</p>
              </div>
              <ArrowRight className="text-fg-2 size-5 shrink-0" aria-hidden />
            </div>
          </Card>
        </button>
      </Reveal>
      <Stagger className="mt-6 grid gap-3 md:grid-cols-2 lg:max-w-[820px] md:gap-4" itemClassName="h-full">
        {ITEMS.map((t) => (
          <div key={t.to} className="h-full">
            <button type="button" onClick={() => nav(t.to)} className={cn('surface-1 flex h-full w-full items-start gap-4 rounded-lg border border-transparent p-4 text-left', CARD_HOVER)}>
              <span className="surface-2 inline-flex size-12 shrink-0 items-center justify-center rounded-md [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{t.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="text-body block font-semibold">{t.title}</span>
                <span className="text-meta text-fg-2 block">{t.desc}</span>
              </span>
            </button>
          </div>
        ))}
      </Stagger>
    </Screen>
  )
}
