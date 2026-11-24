import { useNavigate } from 'react-router-dom'
import { Card, Screen, SectionHeader, TopBar } from '@/ui'
import { languagePacks } from '@/content'

const excerpt = (s: string) => (s.length > 110 ? s.slice(0, s.lastIndexOf(' ', 110)) + '…' : s)

export default function Languages() {
  const nav = useNavigate()
  return (
    <Screen>
      <TopBar title="World Voice" onBack={() => nav(-1)} />
      <Card variant="hero" className="mt-4">
        <p className="text-meta text-fg-2">Sing beyond your mother tongue</p>
        <h1 className="mt-1 text-title font-bold">Foreign sounds build a whole voice</h1>
        <p className="mt-2 text-meta text-fg-2">
          Each language asks your mouth, tongue and breath to move differently: pure vowels, rolled r's, tones, aspirated consonants. Practising them widens your articulation and control, and that carries over to every song you sing.
        </p>
      </Card>

      <section className="mt-8">
        <SectionHeader title="Languages" />
        <ul className="flex flex-col gap-2">
          {languagePacks.map((l) => (
            <li key={l.code}>
              <button type="button" onClick={() => nav(`/languages/${l.code}`)} className="surface-1 flex w-full items-start gap-4 rounded-xl p-4 text-left active:scale-[0.99]">
                <span className="surface-2 inline-flex size-14 shrink-0 items-center justify-center rounded-sm text-title" aria-hidden>{l.flag}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-body font-semibold">{l.name} <span className="font-normal text-fg-2">· {l.nativeName}</span></span>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-fg-2">{l.exercises.length} ex</span>
                  </span>
                  <span className="mt-1 block text-meta text-fg-2">{excerpt(l.whyItHelps)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </Screen>
  )
}
