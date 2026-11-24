import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Reveal, Screen, TopBar } from '@/ui'

/** Common frame for instrument tools: top bar with back to the hub, optional lead text. */
export function ToolShell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  const nav = useNavigate()
  return (
    <Screen>
      <TopBar title={title} onBack={() => nav('/instruments')} />
      {lead && <Reveal><p className="mt-1 max-w-[60ch] text-meta text-fg-2">{lead}</p></Reveal>}
      <div className="mt-4">{children}</div>
    </Screen>
  )
}

/** Two columns on lg+ (console/visual left, controls right); stacked on phones/tablets. */
export function Split({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <Reveal className="min-w-0">{left}</Reveal>
      <Reveal className="min-w-0" delay={0.05}>{right}</Reveal>
    </div>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="mb-2 text-micro uppercase tracking-wide text-fg-2">{children}</p>
}
