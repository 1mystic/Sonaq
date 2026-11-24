import { Compass, Mic, Play, Settings } from 'lucide-react'
import { Screen, TopBar } from '@/ui'
import { Logo, LogoMark, Wordmark } from './index'
import { apricot, canvas, tagline } from './brand'

const swatches = [
  ['ember / apricot-50', apricot[50]], ['flare / apricot-200', apricot[200]], ['violet / apricot-400', apricot[400]],
  ['violet (light)', apricot['400Light']], ['iris / apricot-600', apricot[600]],
  ['ink-900 canvas', canvas.dark], ['canvas light', canvas.light],
] as const
const type = [
  ['Display', 'text-display font-bold'], ['Title', 'text-title font-bold'], ['Section', 'text-section font-semibold'],
  ['Body', 'text-body'], ['Meta', 'text-meta text-fg-2'], ['Micro', 'text-micro text-fg-3'],
]

function Panel({ title, children, theme }: { title: string; children: React.ReactNode; theme?: 'dark' | 'light' }) {
  return (
    <section data-theme={theme} className="rounded-2xl border border-line bg-ink-850 p-5" style={theme ? { background: theme === 'light' ? canvas.light : canvas.dark, color: theme === 'light' ? '#16130F' : '#fff' } : undefined}>
      <h2 className="text-meta mb-4 font-semibold uppercase tracking-wider opacity-60">{title}</h2>
      {children}
    </section>
  )
}

export default function BrandKit() {
  return (
    <Screen className="overflow-x-clip">
      <TopBar title="Brand kit" />
      <div className="mt-4"><Logo size={44} /></div>
      <p className="text-body text-fg-2 mt-3">{tagline}</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Tile / glass / mono (dark)" theme="dark">
          <div className="flex flex-wrap items-center gap-6">
            <LogoMark size={96} /><LogoMark size={96} variant="glass" /><LogoMark size={96} variant="mono" />
          </div>
        </Panel>
        <Panel title="Mono on light" theme="light">
          <div className="flex flex-wrap items-center gap-6">
            <LogoMark size={96} /><LogoMark size={96} variant="mono" />
            <span className="inline-flex items-center gap-3"><LogoMark size={40} variant="mono" /><Wordmark size={24} /></span>
          </div>
        </Panel>
        <Panel title="Sizes">
          <div className="flex flex-wrap items-end gap-4">{[16, 24, 32, 48, 64].map((s) => <LogoMark key={s} size={s} />)}</div>
        </Panel>
        <Panel title="Lockups">
          <div className="flex flex-col gap-4"><Logo size={32} /><Logo size={56} /></div>
        </Panel>
        <Panel title="Palette">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {swatches.map(([n, c]) => (
              <div key={n}>
                <div className="h-14 rounded-lg border border-line-strong" style={{ background: c }} />
                <div className="text-meta mt-1.5 font-medium">{n}</div>
                <div className="text-micro text-fg-3 font-mono">{c}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 h-10 rounded-lg" style={{ background: `linear-gradient(135deg, #fff, ${apricot[200]}, ${apricot[400]})` }} />
        </Panel>
        <Panel title="Type scale (Plus Jakarta Sans)">
          <div className="flex flex-col gap-2">
            {type.map(([n, c]) => <div key={n} className={c}>{n} <span className="text-fg-3 font-mono text-micro">{n === 'Display' ? '36' : ''}</span></div>)}
            <div className="font-mono text-section">0123 · 440 Hz · A4</div>
          </div>
        </Panel>
        <Panel title="Icons (lucide, 1.75 stroke)">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            {[16, 20, 24, 32].map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <div className="flex gap-1.5"><Mic size={s} strokeWidth={1.75} /><Play size={s} strokeWidth={1.75} /><Compass size={s} strokeWidth={1.75} /><Settings size={s} strokeWidth={1.75} /></div>
                <span className="text-micro text-fg-3">{s}px</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </Screen>
  )
}
