import type { ReactNode } from 'react'

/** Inline: **bold**, *italic*. Builds React nodes only (no raw HTML). */
export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    out.push(
      tok.startsWith('**')
        ? <strong key={i++} className="font-semibold text-fg">{tok.slice(2, -2)}</strong>
        : <em key={i++} className="italic">{tok.slice(1, -1)}</em>,
    )
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const BULLET = /^\s*[-*•]\s+/
const ORDERED = /^\s*\d+[.)]\s+/

/** Tiny markdown: paragraphs, bullet and numbered lists, bold, italic. */
export function Markdown({ md, className }: { md: string; className?: string }) {
  const blocks = md.trim().split(/\n\s*\n/)
  return (
    <div className={className}>
      {blocks.map((b, bi) => {
        const lines = b.split('\n').filter((l) => l.trim())
        if (lines.length && lines.every((l) => BULLET.test(l))) {
          return (
            <ul key={bi} className="mt-3 list-disc space-y-1 pl-5 text-body text-fg-2 first:mt-0 marker:text-fg-3">
              {lines.map((l, i) => <li key={i}>{inline(l.replace(BULLET, ''))}</li>)}
            </ul>
          )
        }
        if (lines.length && lines.every((l) => ORDERED.test(l))) {
          return (
            <ol key={bi} className="mt-3 list-decimal space-y-1 pl-5 text-body text-fg-2 first:mt-0 marker:font-mono marker:text-fg-3">
              {lines.map((l, i) => <li key={i}>{inline(l.replace(ORDERED, ''))}</li>)}
            </ol>
          )
        }
        return <p key={bi} className="mt-3 text-body text-fg-2 first:mt-0">{inline(lines.join(' '))}</p>
      })}
    </div>
  )
}
