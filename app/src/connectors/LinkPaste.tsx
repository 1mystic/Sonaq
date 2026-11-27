import { useState } from 'react'
import { ClipboardPaste, Play } from 'lucide-react'
import { Button, cn } from '@/ui'
import { parseYouTubeLink } from './link'
import { useConnectors } from './store'

/** Paste any YouTube / YouTube Music link, then play it. */
export function LinkPaste({ className, onPlayed }: { className?: string; onPlayed?: () => void }) {
  const play = useConnectors((s) => s.play)
  const [v, setV] = useState('')
  const [err, setErr] = useState('')
  const go = (text = v) => {
    const src = parseYouTubeLink(text)
    if (!src) { setErr('That does not look like a YouTube or YouTube Music link.'); return }
    setErr(''); setV(''); play(src); onPlayed?.()
  }
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText()
      setV(t)
      if (parseYouTubeLink(t)) go(t)
      else setErr('Nothing playable on the clipboard. Copy a YouTube link first.')
    } catch { setErr('Clipboard is blocked here. Paste the link into the box instead.') }
  }
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); go() }}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={v}
          onChange={(e) => { setV(e.target.value); setErr('') }}
          placeholder="Paste a YouTube or YouTube Music link"
          aria-label="YouTube link"
          inputMode="url"
          autoComplete="off"
          className={cn('field h-12 w-full min-w-0 shrink-0 rounded-full sm:flex-1 px-5 text-body', err && 'border-near')}
        />
        <div className="flex gap-2">
          <Button type="button" variant="surface" icon={<ClipboardPaste />} onClick={paste} className="flex-1 sm:flex-none">Paste</Button>
          <Button type="submit" icon={<Play />} disabled={!v.trim()} className="flex-1 sm:flex-none">Play</Button>
        </div>
      </div>
      {err && <p className="mt-2 text-meta text-near" role="alert">{err}</p>}
    </form>
  )
}
