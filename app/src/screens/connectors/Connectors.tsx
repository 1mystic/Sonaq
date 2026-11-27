import { useNavigate } from 'react-router-dom'
import { ArrowRight, Cloud, Lock, Music2, ShieldCheck } from 'lucide-react'
import { Badge, Button, Card, Reveal, Screen, Stagger, TopBar } from '@/ui'

const SOON = ['Spotify', 'Apple Music']

export default function Connectors() {
  const nav = useNavigate()
  return (
    <Screen>
      <TopBar title="Connectors" subtitle="Bring the music you already love into Sonaq." />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-8">
        <Reveal>
          <Card variant="glow" className="rounded-2xl p-5 md:p-6">
            <div className="flex items-start gap-4">
              <span className="bg-accent text-on-accent inline-flex size-14 shrink-0 items-center justify-center rounded-xl shadow-glow"><Music2 className="size-6" strokeWidth={1.75} /></span>
              <div className="min-w-0">
                <h2 className="text-title font-bold">YouTube Music</h2>
                <p className="mt-1 text-body text-fg-2">Stream by link, no sign-in needed.</p>
                <Badge tone="ok" className="mt-2">Ready</Badge>
              </div>
            </div>
            <p className="mt-4 max-w-[60ch] text-body text-fg-2">
              Paste any YouTube or YouTube Music link, or a public or unlisted playlist. It plays in YouTube's official player, right inside Sonaq, and you can sing along with a live pitch trace and your own synced lyrics.
            </p>
            <Button className="mt-5" size="lg" icon={<ArrowRight />} onClick={() => nav('/connectors/youtube')}>Open YouTube Music</Button>
            <div className="surface-2 mt-5 flex items-center justify-between gap-3 rounded-lg p-3 opacity-60" aria-disabled>
              <span className="inline-flex items-center gap-3 text-meta font-semibold"><Cloud className="size-[18px]" strokeWidth={1.75} aria-hidden /> Sync my playlists</span>
              <Badge>Coming later</Badge>
            </div>
          </Card>
        </Reveal>

        <div className="flex flex-col gap-6">
          <Reveal>
            <Card>
              <h3 className="flex items-center gap-2 text-section font-semibold"><ShieldCheck className="size-5 text-fg-2" strokeWidth={1.75} aria-hidden /> What Sonaq accesses</h3>
              <ul className="mt-3 space-y-2 text-meta text-fg-2">
                <li>Nothing from your account. There is no sign-in and no permission to grant.</li>
                <li>Playback is YouTube's own player, always visible. Sonaq never extracts or records the audio.</li>
                <li>Your saved links and recent tracks stay on this device.</li>
              </ul>
            </Card>
          </Reveal>
          <Reveal>
            <Card className="flex items-start gap-3">
              <Lock className="mt-0.5 size-5 shrink-0 text-fg-2" strokeWidth={1.75} aria-hidden />
              <p className="text-meta text-fg-2">Your microphone is only used on the Sing page, only after you start it, and it never leaves your device.</p>
            </Card>
          </Reveal>
        </div>
      </div>

      <Reveal className="mt-8"><h2 className="mb-4 text-section font-semibold">More services</h2></Reveal>
      <Stagger className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {SOON.map((n) => (
          <Card key={n} className="flex items-center justify-between opacity-55" aria-disabled>
            <span className="inline-flex items-center gap-3 text-body font-semibold"><span className="surface-2 inline-flex size-11 items-center justify-center rounded-md text-fg-2"><Music2 className="size-5" strokeWidth={1.75} aria-hidden /></span>{n}</span>
            <Badge>Coming soon</Badge>
          </Card>
        ))}
      </Stagger>
    </Screen>
  )
}
