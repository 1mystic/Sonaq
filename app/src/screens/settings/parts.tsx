import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Button, Card, Reveal, Sheet, cn } from '@/ui'

export function Group({ id, title, icon, children }: { id: string; title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Reveal>
      <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24">
        <h2 id={`${id}-h`} className="mb-3 flex items-center gap-2 text-section font-semibold">
          <span className="text-fg-2 [&>svg]:size-5" aria-hidden>{icon}</span>
          {title}
        </h2>
        <Card padded={false} className="divide-y divide-[var(--color-line)] overflow-hidden">{children}</Card>
      </section>
    </Reveal>
  )
}

/** Label + description on the left, control on the right. `stack` puts the control under the text. */
export function Row({ label, desc, children, stack, danger }: { label: string; desc?: string; children?: ReactNode; stack?: boolean; danger?: boolean }) {
  return (
    <div className={cn('flex gap-3 p-4', stack ? 'flex-col' : 'min-h-16 flex-col justify-between sm:flex-row sm:items-center')}>
      <div className="min-w-0 flex-1">
        <p className={cn('text-body font-semibold', danger && 'text-off')}>{label}</p>
        {desc && <p className="mt-0.5 text-meta text-fg-2">{desc}</p>}
      </div>
      {children != null && <div className={cn('flex shrink-0 items-center gap-2', stack && 'w-full', !stack && 'sm:max-w-[60%]')}>{children}</div>}
    </div>
  )
}

/** Fully clickable row with the interactive hover treatment. */
export function ActionRow({ label, desc, value, icon, onClick, href, danger, external }: {
  label: string; desc?: string; value?: string; icon?: ReactNode; onClick?: () => void; href?: string; danger?: boolean; external?: boolean
}) {
  const cls = 'interactive flex min-h-16 w-full items-center gap-3 p-4 text-left'
  const inner = (
    <>
      {icon && <span className={cn('inline-flex shrink-0 text-fg-2 [&>svg]:size-5', danger && 'text-off')}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={cn('block text-body font-semibold', danger && 'text-off')}>{label}</span>
        {desc && <span className="mt-0.5 block text-meta text-fg-2">{desc}</span>}
      </span>
      {value && <span className="max-w-[40%] truncate text-meta text-fg-2">{value}</span>}
      <ChevronRight className="size-5 shrink-0 text-fg-3" aria-hidden />
    </>
  )
  if (href) return <a href={href} className={cls} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{inner}</a>
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>
}

export function TextField({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-meta text-fg-2">{label}</span>
      <span className="field flex h-12 items-center rounded-lg px-3">
        <input {...p} className="h-full w-full bg-transparent text-body text-fg outline-none placeholder:text-fg-3" />
      </span>
    </label>
  )
}

/** Confirmation sheet with confirm + cancel. */
export function ConfirmSheet({ open, onClose, title, body, confirmLabel, onConfirm, tone = 'danger', busy }: {
  open: boolean; onClose: () => void; title: string; body: ReactNode; confirmLabel: string; onConfirm: () => void | Promise<void>; tone?: 'danger' | 'neutral'; busy?: boolean
}) {
  const [working, setWorking] = useState(false)
  const run = async () => { setWorking(true); try { await onConfirm() } finally { setWorking(false) } }
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="text-body text-fg-2">{body}</div>
      <div className="mt-6 flex flex-col gap-3">
        <Button full variant={tone === 'danger' ? 'white' : 'accent'} loading={busy || working} onClick={run}>{confirmLabel}</Button>
        <Button full variant="surface" onClick={onClose}>Cancel</Button>
      </div>
    </Sheet>
  )
}

export function downloadText(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const sonaqKeys = () => Object.keys(localStorage).filter((k) => k.startsWith('sonaq-'))
