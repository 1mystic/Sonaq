import { useEffect, useMemo, useRef, useState } from 'react'
import { FileUp, Hand, Wand2 } from 'lucide-react'
import { Button, SegmentedControl, Sheet, ToggleSwitch, cn } from '@/ui'
import { cleanPaste } from '@/songs/lyrics'

type Tab = 'paste' | 'import'

export interface AddLyricsSheetProps {
  open: boolean
  onClose: () => void
  /** Existing lines as text, to edit them. */
  initialText: string
  editing: boolean
  /** Apply pasted text. Returns false when nothing could be added. */
  onSubmit: (text: string, strip: boolean) => boolean
  /** Read a dropped or chosen file. Returns false when nothing could be read. */
  onFile: (f: File) => Promise<boolean>
  onAutoTime: () => void
  onStartTap: () => void
}

export function AddLyricsSheet({ open, onClose, initialText, editing, onSubmit, onFile, onAutoTime, onStartTap }: AddLyricsSheetProps) {
  const [tab, setTab] = useState<Tab>('paste')
  const [text, setText] = useState('')
  const [strip, setStrip] = useState(true)
  const [done, setDone] = useState(false)
  const [drag, setDrag] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) { setText(initialText); setDone(false); setTab('paste') }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const count = useMemo(() => cleanPaste(text, strip).length, [text, strip])
  const take = async (f: File | undefined) => { if (f && (await onFile(f))) setDone(true) }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Edit lyrics' : 'Add lyrics'}>
      {done ? (
        <div className="space-y-4">
          <p className="text-meta text-fg-2">Lines added. Give them timing now, or do it later in the studio.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button full icon={<Wand2 />} onClick={() => { onClose(); onAutoTime() }}>Auto-time from melody</Button>
            <Button full variant="surface" icon={<Hand />} onClick={() => { onClose(); onStartTap() }}>Start tapping</Button>
          </div>
          <Button full variant="ghost" onClick={onClose}>Done</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <SegmentedControl<Tab> aria-label="How to add lyrics" value={tab} onChange={setTab} options={[{ value: 'paste', label: 'Paste' }, { value: 'import', label: 'Import file' }]} />
          {tab === 'paste' ? (
            <>
              <textarea
                value={text} onChange={(e) => setText(e.target.value)} rows={10} aria-label="Lyrics text"
                placeholder={'One line per row:\nFirst line of the song\nSecond line\n\nOr add a translation or romanization after a bar:\nSayonara | Goodbye'}
                className="field w-full resize-y rounded-md p-3 text-meta"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-meta text-fg-2" aria-live="polite">{count} line{count === 1 ? '' : 's'}</span>
                <label className="flex items-center gap-2 text-meta text-fg-2">
                  Strip section tags
                  <ToggleSwitch checked={strip} onChange={setStrip} label="Strip section tags" />
                </label>
              </div>
              <Button full disabled={!count} onClick={() => { if (onSubmit(text, strip)) { if (editing) onClose(); else setDone(true) } }}>
                {editing ? `Apply ${count} lines` : `Add ${count} lines`}
              </Button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => file.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); void take(e.dataTransfer.files[0]) }}
                className={cn('interactive flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong p-6 text-center', drag && 'interactive-on')}
              >
                <FileUp className="size-7 text-fg-2" aria-hidden />
                <span className="text-body font-semibold">Drop a file or tap to choose</span>
                <span className="text-micro text-fg-3">.lrc (timed), .json (exported from here), .txt (plain lines)</span>
              </button>
              <input ref={file} type="file" hidden accept=".lrc,.json,.txt,text/plain,application/json" aria-label="Choose lyrics file" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
            </>
          )}
        </div>
      )}
    </Sheet>
  )
}
