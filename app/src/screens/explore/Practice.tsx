import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Globe, Play, SlidersHorizontal, Target, Wrench } from 'lucide-react'
import { Button, Card, Carousel, Chip, EmptyState, ListRow, Reveal, Screen, SearchBar, SectionHeader, SegmentedControl, Sheet, Stagger } from '@/ui'
import { allExercises } from '@/content'
import { ALL_SKILLS } from '@/engine/assessment'
import { SKILL_LABEL } from '@/engine/planner'
import type { Category, Exercise, Skill } from '@/types'
import { CARD_HOVER } from '../core/fx'
import { CATEGORY_LABEL, categoryIcon, mins } from './icons'

const PAGE = 30
const CATS = Object.keys(CATEGORY_LABEL) as Category[]
const LEVELS = [{ value: 'all', label: 'All' }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))]

function MixCard({ title, blurb, items, onStart }: { title: string; blurb: string; items: Exercise[]; onStart: () => void }) {
  return (
    <Card variant="hero" className="w-[300px] md:w-full">
      <p className="text-meta text-fg-2">Daily Mix</p>
      <h3 className="text-title font-bold">{title}</h3>
      <p className="mb-4 mt-1 text-meta text-fg-2">{blurb}</p>
      <div className="mb-4 flex gap-2">
        {items.map((e) => (
          <span key={e.id} className="surface-2 inline-flex size-14 items-center justify-center rounded-sm text-fg-2 [&>svg]:size-6 [&>svg]:stroke-[1.75]" aria-hidden>
            {categoryIcon(e.category)}
          </span>
        ))}
      </div>
      <Button variant="white" size="sm" icon={<Play className="size-4 fill-current" />} onClick={onStart} disabled={!items.length}>
        Start · {mins(items.reduce((a, e) => a + e.durationSec, 0))} min
      </Button>
    </Card>
  )
}

export default function Practice() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [cat, setCat] = useState<Category | 'all'>('all')
  const [level, setLevel] = useState('all')
  const [skills, setSkills] = useState<Skill[]>([])
  const [sheet, setSheet] = useState(false)
  const [shown, setShown] = useState(PAGE)

  const setQ = (v: string) => {
    setShown(PAGE)
    setParams(v ? { q: v } : {}, { replace: true })
  }

  const warm = useMemo(() => allExercises.filter((e) => e.tags?.includes('sovt')).slice(0, 3), [])
  const toneDeaf = useMemo(() => allExercises.filter((e) => e.tags?.includes('tone-deaf-friendly')).slice(0, 3), [])

  const results = useMemo(() => {
    const n = q.trim().toLowerCase()
    return allExercises.filter((e) => {
      if (cat !== 'all' && e.category !== cat) return false
      if (level !== 'all' && e.level !== Number(level)) return false
      if (skills.length && !skills.some((s) => e.skills.includes(s))) return false
      if (!n) return true
      const hay = [e.title, e.summary, e.category, ...(e.tags ?? []), ...e.skills.map((s) => SKILL_LABEL[s])].join(' ').toLowerCase()
      return hay.includes(n)
    })
  }, [q, cat, level, skills])

  const filtering = q || cat !== 'all' || level !== 'all' || skills.length > 0
  const toggleSkill = (s: Skill) => setSkills((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))

  return (
    <Screen>
      <Reveal>
      <header className="pt-4">
        <h1 className="text-title font-bold lg:text-display">Practice</h1>
        <p className="mt-1 text-meta text-fg-2">{allExercises.length} exercises for every voice, level and goal.</p>
      </header>

      <SearchBar className="mt-4 lg:max-w-[560px]" value={q} onChange={setQ} placeholder="Search exercises" pillLabel="Coach" onPillClick={() => nav('/session')} />
      </Reveal>

      {!filtering && (
        <Reveal className="mt-8">
          <SectionHeader title="Daily Mix" />
          <Carousel className="md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3 [&>*]:md:shrink [&>*]:md:min-w-0">
            <MixCard title="Quick warm-up" blurb="Three gentle SOVT exercises to wake the voice up." items={warm} onStart={() => warm[0] && nav(`/exercise/${warm[0].id}`)} />
            <MixCard title="Tone-deaf toolkit" blurb="Friendly pitch practice with visual feedback." items={toneDeaf} onStart={() => toneDeaf[0] && nav(`/exercise/${toneDeaf[0].id}`)} />
          </Carousel>
          <Stagger className="mt-4 grid grid-cols-3 gap-2 md:gap-3" itemClassName="[&>*]:h-full">
            {[
              { to: '/tools', label: 'Tools', icon: <Wrench /> },
              { to: '/tracks', label: 'Tracks', icon: <Target /> },
              { to: '/languages', label: 'World Voice', icon: <Globe /> },
            ].map((l) => (
              <button key={l.to} type="button" onClick={() => nav(l.to)} className={`surface-1 flex min-h-[88px] w-full flex-col items-center justify-center gap-2 rounded-lg border border-transparent p-3 text-meta font-semibold [&>svg]:size-6 ${CARD_HOVER} [&>svg]:stroke-[1.75] [&>svg]:text-fg-2`}>
                {l.icon}
                {l.label}
              </button>
            ))}
          </Stagger>
        </Reveal>
      )}

      <Reveal className="mt-8 xl:grid xl:grid-cols-[272px_minmax(0,1fr)] xl:items-start xl:gap-10">
        <div className="xl:sticky xl:top-8">
        <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Chip icon={<SlidersHorizontal />} selected={skills.length > 0} onClick={() => setSheet(true)}>
            Skills{skills.length ? ` · ${skills.length}` : ''}
          </Chip>
          <Chip selected={cat === 'all'} onClick={() => { setCat('all'); setShown(PAGE) }}>All</Chip>
          {CATS.map((c) => (
            <Chip key={c} selected={cat === c} onClick={() => { setCat(c); setShown(PAGE) }}>{CATEGORY_LABEL[c]}</Chip>
          ))}
        </div>
        <div className="mb-4 flex items-center gap-3 xl:flex-col xl:items-stretch xl:gap-2">
          <span className="text-meta text-fg-2">Level</span>
          <SegmentedControl className="flex-1" aria-label="Level" options={LEVELS} value={level} onChange={(v) => { setLevel(v); setShown(PAGE) }} />
        </div>
        </div>
        <div className="min-w-0">
        <SectionHeader title={filtering ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'All exercises'} />
        {results.length === 0 ? (
          <EmptyState
            icon={<Target />}
            title="Nothing matches"
            body="Try a different word, or clear the filters to see everything."
            action={<Button variant="surface" size="sm" onClick={() => { setQ(''); setCat('all'); setLevel('all'); setSkills([]) }}>Clear filters</Button>}
          />
        ) : (
          <Stagger className="grid gap-2 md:grid-cols-2 md:gap-3 xl:grid-cols-2 2xl:grid-cols-3" key={`${q}${cat}${level}${skills.join()}`}>
            {results.slice(0, shown).map((e) => (
              <div key={e.id}>
                <ListRow
                  thumb={{ kind: 'icon', icon: categoryIcon(e.category) }}
                  title={e.title}
                  subtitle={`Level ${e.level} · ${mins(e.durationSec)} min · ${SKILL_LABEL[e.skills[0]]}`}
                  onPress={() => nav(`/exercise/${e.id}`)}
                  onPlay={() => nav(`/exercise/${e.id}`)}
                  playLabel={`Start ${e.title}`}
                />
              </div>
            ))}
          </Stagger>
        )}
        {results.length > shown && (
          <div className="mt-4 flex justify-center">
            <Button variant="surface" size="sm" icon={<ChevronRight className="rotate-90" />} onClick={() => setShown((n) => n + PAGE)}>
              Show more
            </Button>
          </div>
        )}
        </div>
      </Reveal>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Filter by skill">
        <div className="flex flex-wrap gap-2">
          {ALL_SKILLS.map((s) => (
            <Chip key={s} selected={skills.includes(s)} onClick={() => { toggleSkill(s); setShown(PAGE) }}>{SKILL_LABEL[s]}</Chip>
          ))}
        </div>
        <div className="mt-8 flex gap-3">
          <Button variant="surface" full onClick={() => setSkills([])}>Clear</Button>
          <Button variant="accent" full onClick={() => setSheet(false)}>Show {results.length}</Button>
        </div>
      </Sheet>
    </Screen>
  )
}
