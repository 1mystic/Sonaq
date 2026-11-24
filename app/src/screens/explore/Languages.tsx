import { useNavigate } from 'react-router-dom'
import { Card, Reveal, Screen, SectionHeader, Stagger, TopBar, cn } from '@/ui'
import { CARD_HOVER } from '../core/fx'
import { languagePacks } from '@/content'

const excerpt = (s: string) => (s.length > 110 ? s.slice(0, s.lastIndexOf(' ', 110)) + '…' : s)

export default function Languages() {
  const nav = useNavigate()
  return (
    <Screen>
      <TopBar title="World Voice" onBack={() => nav(-1)} />
      <Reveal><Card variant="hero" className="mt-4 lg:max-w-[820px]">
        <p className="text-meta text-fg-2">Sing beyond your mother tongue</p>
        <h1 className="mt-1 text-title font-bold">Foreign sounds build a whole voice</h1>
        <p className="mt-2 text-meta text-fg-2">
          Each language asks your mouth, tongue and breath to move differently: pure vowels, rolled r's, tones, aspirated consonants. Practising them widens your articulation and control, and that carries over to every song you sing.
        </p>
      </Card></Reveal>

      <Reveal className="mt-8">
        <SectionHeader title="Languages" />
        <Stagger className="grid gap-2 md:grid-cols-2 md:gap-3 xl:grid-cols-3" itemClassName="h-full">
          {languagePacks.map((l) => (
            <div key={l.code} className="h-full">
              <button type="button" onClick={() => nav(`/languages/${l.code}`)} className={cn('surface-1 flex h-full w-full items-start gap-4 rounded-xl border border-transparent p-4 text-left', CARD_HOVER)}>
                <span className="surface-2 inline-flex size-14 shrink-0 items-center justify-center rounded-sm text-title" aria-hidden>{l.flag}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-body font-semibold">{l.name} <span className="font-normal text-fg-2">· {l.nativeName}</span></span>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-fg-2">{l.exercises.length} ex</span>
                  </span>
                  <span className="mt-1 block text-meta text-fg-2">{excerpt(l.whyItHelps)}</span>
                </span>
              </button>
            </div>
          ))}
        </Stagger>
      </Reveal>
    </Screen>
  )
}
