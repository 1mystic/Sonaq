import { Fragment } from 'react'
import type { ReactNode } from 'react'
import { Lightbulb } from 'lucide-react'
import { SegmentedControl } from '@/ui'
import type { KeysLabelMode } from '@/content/keys'
import { Markdown } from '@/screens/explore/md'
import { useKeys } from './store'

/** Lesson body: markdown-ish string; paragraphs starting with "> " become callouts. Builds React nodes only. */
export function LessonBody({ md }: { md: string }) {
  const blocks = md.split(/\n\s*\n/)
  const out: ReactNode[] = []
  let buf: string[] = []
  const flush = () => { if (buf.length) { out.push(<Markdown key={'m' + out.length} md={buf.join('\n\n')} />); buf = [] } }
  blocks.forEach((b) => {
    if (b.startsWith('> ')) {
      flush()
      out.push(
        <div key={'c' + out.length} className="surface-1 rounded-xl border-l-4 border-violet p-4">
          <div className="mb-2 flex items-center gap-2 text-micro font-semibold uppercase text-violet"><Lightbulb className="size-4" aria-hidden />Good to know</div>
          <Markdown md={b.slice(2)} />
        </div>,
      )
    } else buf.push(b)
  })
  flush()
  return <div className="space-y-4">{out.map((n, i) => <Fragment key={i}>{n}</Fragment>)}</div>
}

export function LabelSwitch({ className }: { className?: string }) {
  const labels = useKeys((s) => s.labels)
  const set = useKeys((s) => s.setLabels)
  return (
    <SegmentedControl<KeysLabelMode>
      aria-label="Key labels"
      className={className}
      value={labels}
      onChange={set}
      options={[{ value: 'none', label: 'Off' }, { value: 'names', label: 'Names' }, { value: 'sargam', label: 'Sargam' }]}
    />
  )
}

export function SectionTitle({ eyebrow, title, className }: { eyebrow?: string; title: string; className?: string }) {
  return (
    <div className={className}>
      {eyebrow && <p className="text-meta text-fg-2">{eyebrow}</p>}
      <h2 className="text-section font-semibold">{title}</h2>
    </div>
  )
}
export const KEYS_BASE = '/instruments/keys'
