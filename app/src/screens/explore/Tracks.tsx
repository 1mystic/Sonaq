import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { Badge, ListRow, MediaTile, Reveal, Screen, SectionHeader, Stagger, TopBar } from '@/ui'
import { careerTracks } from '@/content'
import { useUser } from '@/store'
import { iconByName } from './icons'

const POPULAR = ['pop-singer', 'rock-metal', 'musical-theatre', 'kpop-jpop', 'tone-deaf-starter', 'hobbyist']

export default function Tracks() {
  const nav = useNavigate()
  const current = useUser((s) => s.profile.trackId)
  const popular = POPULAR.map((id) => careerTracks.find((t) => t.id === id)).filter((t) => !!t)

  return (
    <Screen>
      <TopBar title="Tracks" onBack={() => nav(-1)} />
      <Reveal><header className="mt-4">
        <h1 className="text-title font-bold">Career tracks</h1>
        <p className="mt-1 text-meta text-fg-2">Pick the road you want to walk. Your daily plan follows it.</p>
      </header></Reveal>

      <Reveal className="mt-8">
        <SectionHeader title="Popular" />
        <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" itemClassName="[&>*]:!w-full">
          {popular.map((t) => (
            <MediaTile
              key={t.id}
              thumb={{ kind: 'gradient', icon: iconByName(t.icon) }}
              title={t.title}
              meta={t.id === current ? 'Your track' : t.tagline}
              cta={t.id === current ? 'View' : 'Explore'}
              onCta={() => nav(`/tracks/${t.id}`)}
              onPress={() => nav(`/tracks/${t.id}`)}
            />
          ))}
        </Stagger>
      </Reveal>

      <Reveal className="mt-8">
        <SectionHeader title="All tracks" />
        <Stagger className="grid gap-2 md:grid-cols-2 md:gap-3 xl:grid-cols-3">
          {careerTracks.map((t) => (
            <div key={t.id}>
              <ListRow
                thumb={{ kind: 'icon', icon: iconByName(t.icon) }}
                title={t.title}
                subtitle={t.tagline}
                meta={t.id === current ? undefined : `${t.milestones.length} steps`}
                trailing={t.id === current ? <Badge tone="ok" className="gap-1"><Check className="size-3" aria-hidden />Current</Badge> : undefined}
                onPress={() => nav(`/tracks/${t.id}`)}
                playLabel={`Open ${t.title}`}
              />
            </div>
          ))}
        </Stagger>
      </Reveal>
    </Screen>
  )
}
