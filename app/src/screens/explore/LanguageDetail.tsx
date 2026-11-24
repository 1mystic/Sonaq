import { useNavigate, useParams } from 'react-router-dom'
import { Globe, Volume2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, ListRow, Reveal, Screen, SectionHeader, Stagger, TopBar, cn, useToast } from '@/ui'
import { hasVoice, speak } from '@/audio'
import { languagePacks } from '@/content'
import { SKILL_LABEL } from '@/engine/planner'
import { CARD_HOVER } from '../core/fx'
import { BCP47, categoryIcon, mins } from './icons'

export default function LanguageDetail() {
  const nav = useNavigate()
  const { code } = useParams()
  const { toast } = useToast()
  const pack = languagePacks.find((l) => l.code === code)

  if (!pack) {
    return (
      <Screen>
        <TopBar title="World Voice" onBack={() => nav('/languages')} />
        <EmptyState icon={<Globe />} title="Language not found" action={<Button variant="surface" onClick={() => nav('/languages')}>All languages</Button>} />
      </Screen>
    )
  }
  const bcp = BCP47[pack.code] ?? pack.code

  const say = (sound: string) => {
    if (hasVoice(bcp) && speak(sound, bcp, 0.85)) return
    toast(`No voice installed for ${pack.name}. Use the IPA and hint.`, 'warn')
  }

  return (
    <Screen>
      <TopBar title={pack.name} onBack={() => nav('/languages')} />
      <Reveal>
        <div className="mt-4 flex items-center gap-4">
          <span className="surface-2 inline-flex size-16 shrink-0 items-center justify-center rounded-xl text-display" aria-hidden>{pack.flag}</span>
          <div>
            <h1 className="text-title font-bold lg:text-display">{pack.nativeName}</h1>
            <p className="text-meta text-fg-2">{pack.name}</p>
          </div>
        </div>
        <p className="mt-4 max-w-[72ch] text-body text-fg-2">{pack.whyItHelps}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {pack.skills.map((s) => <Badge key={s}>{SKILL_LABEL[s]}</Badge>)}
        </div>
      </Reveal>

      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start xl:gap-10">
        <Reveal className="mt-8">
          <SectionHeader title="Sounds" />
          <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-3" itemClassName="h-full">
            {pack.phonemes.map((p, i) => (
              <div key={i} className="h-full">
                <button type="button" onClick={() => say(p.sound)} aria-label={`Hear ${p.sound}`} className={cn('surface-1 flex h-full w-full flex-col rounded-xl border border-transparent p-4 text-left', CARD_HOVER)}>
                  <span className="flex items-start justify-between">
                    <span className="text-display font-bold leading-none">{p.sound}</span>
                    <Volume2 className="size-4 text-fg-3" aria-hidden />
                  </span>
                  <span className="mt-2 text-body font-semibold">{p.romanization}</span>
                  <span className="font-mono text-meta text-fg-2">/{p.ipa}/</span>
                  <span className="mt-2 text-meta text-fg-2">{p.englishHint}</span>
                  <span className="mt-2 text-micro text-fg-3">{p.tip}</span>
                </button>
              </div>
            ))}
          </Stagger>
          {pack.phonemes.length === 0 && <Card><p className="text-meta text-fg-2">Sounds are coming soon.</p></Card>}
        </Reveal>

        <Reveal className="mt-8 xl:sticky xl:top-8">
          <SectionHeader title="Exercises" />
          <Stagger className="flex flex-col gap-2">
            {pack.exercises.map((e) => (
              <ListRow
                key={e.id}
                thumb={{ kind: 'icon', icon: categoryIcon(e.category) }}
                title={e.title}
                subtitle={`Level ${e.level} · ${mins(e.durationSec)} min`}
                onPress={() => nav(`/exercise/${e.id}`)}
                onPlay={() => nav(`/exercise/${e.id}`)}
                playLabel={`Start ${e.title}`}
              />
            ))}
          </Stagger>
        </Reveal>
      </div>
    </Screen>
  )
}
