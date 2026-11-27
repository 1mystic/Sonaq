import { useEffect, useRef, useState } from 'react'
import { Plus, Play, Square, Trash2 } from 'lucide-react'
import { effEnd, fmtStamp, parseStamp } from '@/songs/lyrics'
import { Button, IconButton, cn } from '@/ui'
import { toLines, type Row } from './types'

function TimeField({ value, onCommit, label }: { value: number; onCommit: (t: number) => void; label: string }) {
  const [txt, setTxt] = useState(fmtStamp(value))
  const focus = useRef(false)
  useEffect(() => { if (!focus.current) setTxt(fmtStamp(value)) }, [value])
  const commit = () => {
    const t = parseStamp(txt)
    if (t != null && Math.abs(t - value) > 0.0005) onCommit(t)
    else setTxt(fmtStamp(value))
  }
  return (
    <input
      value={txt}
      inputMode="decimal"
      aria-label={label}
      onFocus={(e) => { focus.current = true; e.currentTarget.select() }}
      onBlur={() => { focus.current = false; commit() }}
      onChange={(e) => setTxt(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); e.stopPropagation() }}
      className="field h-9 w-[5.4rem] rounded-sm px-2 text-center font-mono text-micro tabular-nums"
    />
  )
}

export interface TimingsTableProps {
  rows: Row[]
  selectedId: string | null
  position: number
  previewId: string | null
  onEdit: (id: string, patch: Partial<Row>) => void
  onDelete: (id: string) => void
  onRowClick: (r: Row) => void
  onPreview: (r: Row, end: number) => void
  onStopPreview: () => void
  onAdd: () => void
}

export function TimingsTable({ rows, selectedId, position, previewId, onRowClick, onEdit, onDelete, onPreview, onStopPreview, onAdd }: TimingsTableProps) {
  const lines = toLines(rows)
  const selRef = useRef<HTMLDivElement>(null)
  useEffect(() => { selRef.current?.scrollIntoView({ block: 'nearest' }) }, [selectedId])
  if (!rows.length) return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-8 text-center">
      <p className="text-meta text-fg-2">No lines yet. Paste lyrics or import a file to start timing.</p>
      <Button size="sm" icon={<Plus />} onClick={onAdd}>Add lyrics</Button>
    </div>
  )
  return (
    <div className="max-h-[28rem] overflow-y-auto rounded-xl border border-line" role="table" aria-label="Line timings">
      <div className="sticky top-0 z-10 hidden grid-cols-[2rem_5.4rem_5.4rem_minmax(0,1fr)_5.5rem] items-center gap-2 border-b border-line bg-ink-850 px-3 py-2 text-micro text-fg-3 sm:grid" role="row">
        <span>#</span><span className="text-center">Start</span><span className="text-center">End</span><span>Text</span><span />
      </div>
      {rows.map((r, i) => {
        const sel = r.id === selectedId
        const e = effEnd(lines, i)
        const live = position >= r.t && position < e
        return (
          <div
            key={r.id}
            ref={sel ? selRef : undefined}
            role="row"
            onClick={() => onRowClick(r)}
            className={cn(
              'grid cursor-pointer grid-cols-[2rem_1fr_1fr_auto] items-center gap-x-2 gap-y-1.5 border-b border-line px-3 py-2 transition-colors last:border-b-0 sm:grid-cols-[2rem_5.4rem_5.4rem_minmax(0,1fr)_5.5rem]',
              sel ? 'bg-violet/15' : live ? 'bg-violet/8' : 'hover:bg-white/[0.04]',
            )}
          >
            <span className="font-mono text-micro text-fg-3 tabular-nums">{i + 1}</span>
            <div onClick={(ev) => ev.stopPropagation()} className="flex justify-center">
              <TimeField label={`Line ${i + 1} start`} value={r.t} onCommit={(t) => onEdit(r.id, { t, e: r.e != null ? Math.max(r.e, t + 0.1) : r.e })} />
            </div>
            <div onClick={(ev) => ev.stopPropagation()} className="flex justify-center">
              <TimeField label={`Line ${i + 1} end`} value={e} onCommit={(t) => onEdit(r.id, { e: Math.max(t, r.t + 0.1) })} />
            </div>
            <div className="order-last col-span-4 min-w-0 space-y-1 sm:order-none sm:col-span-1" onClick={(ev) => ev.stopPropagation()}>
              <input
                value={r.text}
                aria-label={`Line ${i + 1} text`}
                onChange={(ev) => onEdit(r.id, { text: ev.target.value })}
                onKeyDown={(ev) => ev.stopPropagation()}
                className="h-9 w-full min-w-0 rounded-sm border border-transparent bg-transparent px-2 text-meta text-fg focus:border-line-strong focus:bg-white/[0.04] focus:outline-none"
              />
              {(r.sub || sel) && (
                <input
                  value={r.sub ?? ''}
                  placeholder="Translation or romanization"
                  aria-label={`Line ${i + 1} second line`}
                  onChange={(ev) => onEdit(r.id, { sub: ev.target.value || undefined })}
                  onKeyDown={(ev) => ev.stopPropagation()}
                  className="h-8 w-full min-w-0 rounded-sm border border-transparent bg-transparent px-2 text-micro text-fg-2 placeholder:text-fg-3 focus:border-line-strong focus:bg-white/[0.04] focus:outline-none"
                />
              )}
            </div>
            <div className="flex justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
              {previewId === r.id
                ? <IconButton icon={<Square />} aria-label={`Stop preview of line ${i + 1}`} size={32} onClick={onStopPreview} />
                : <IconButton icon={<Play />} aria-label={`Preview line ${i + 1}`} size={32} onClick={() => onPreview(r, e)} />}
              <IconButton icon={<Trash2 />} aria-label={`Delete line ${i + 1}`} size={32} variant="ghost" onClick={() => onDelete(r.id)} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
