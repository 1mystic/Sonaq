import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Database, Download, Eraser, ExternalLink, Info, Mail, Palette, RefreshCw, Scale, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { Sheet, useToast } from '@/ui'
import { useProgress, useUser } from '@/store'
import { ActionRow, ConfirmSheet, Group, downloadText, sonaqKeys } from './parts'

export const FEEDBACK_EMAIL = '' // TODO: set the support address; the row hides while empty
const VERSION = (import.meta.env.VITE_APP_VERSION as string | undefined) ?? '1.0.0'
const LICENSES = [
  ['React', 'MIT'], ['React Router', 'MIT'], ['Zustand', 'MIT'], ['Motion', 'MIT'], ['Tailwind CSS', 'MIT'],
  ['Lucide', 'ISC'], ['Pitchy', 'MIT'], ['Vite', 'MIT'], ['Firebase JS SDK', 'Apache-2.0'], ['Capacitor', 'MIT'],
]

export function DataSection() {
  const nav = useNavigate()
  const { toast } = useToast()
  const file = useRef<HTMLInputElement>(null)
  const [sheet, setSheet] = useState<'reset' | 'cache' | 'import' | 'privacy' | null>(null)
  const [pending, setPending] = useState<Record<string, string> | null>(null)
  const close = () => setSheet(null)

  const exportData = () => {
    const data: Record<string, string> = {}
    sonaqKeys().forEach((k) => { data[k] = localStorage.getItem(k) ?? '' })
    const stamp = new Date().toISOString()
    downloadText(`sonaq-export-${stamp.slice(0, 19).replace(/[:T]/g, '-')}.json`, JSON.stringify({ app: 'sonaq', exportedAt: stamp, data }, null, 2))
    toast('Data exported', 'ok')
  }

  const onFile = async (f?: File | null) => {
    if (!f) return
    try {
      const j = JSON.parse(await f.text()) as { app?: string; data?: Record<string, unknown> }
      const d = j?.data
      if (j?.app !== 'sonaq' || !d || typeof d !== 'object') throw new Error('bad')
      const clean: Record<string, string> = {}
      for (const [k, v] of Object.entries(d)) if (k.startsWith('sonaq-') && typeof v === 'string') clean[k] = v
      if (!Object.keys(clean).length) throw new Error('empty')
      setPending(clean); setSheet('import')
    } catch { toast('That file is not a valid Sonaq export', 'warn') }
    if (file.current) file.current.value = ''
  }
  const doImport = () => {
    if (!pending) return
    Object.entries(pending).forEach(([k, v]) => localStorage.setItem(k, v))
    toast('Data imported. Reloading', 'ok')
    setTimeout(() => location.reload(), 600)
  }

  const doReset = () => {
    useProgress.getState().resetProgress(); useUser.getState().reset()
    close(); toast('Progress reset', 'ok'); nav('/onboarding', { replace: true })
  }
  const doCache = async () => {
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? []
      await Promise.all(regs.map((r) => r.unregister()))
      if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
      close(); toast('Offline data cleared. Reload to re-download.', 'ok')
    } catch { toast('Could not clear offline data', 'warn') }
  }

  return (
    <Group id="data" title="Data and privacy" icon={<Database />}>
      <ActionRow icon={<Download />} label="Export my data" desc="Download a JSON backup of everything on this device" onClick={exportData} />
      <ActionRow icon={<Upload />} label="Import data" desc="Restore from a Sonaq export file" onClick={() => file.current?.click()} />
      <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label="Import Sonaq data file" onChange={(e) => void onFile(e.target.files?.[0])} />
      <ActionRow icon={<Trash2 />} label="Reset progress" desc="Clear history, skills and profile, then redo setup" danger onClick={() => setSheet('reset')} />
      <ActionRow icon={<Eraser />} label="Clear cache and offline data" desc="Remove cached files and the service worker" onClick={() => setSheet('cache')} />
      <ActionRow icon={<ShieldCheck />} label="Privacy summary" desc="What is stored, and where" onClick={() => setSheet('privacy')} />

      <ConfirmSheet open={sheet === 'reset'} onClose={close} title="Reset progress?" confirmLabel="Yes, reset everything" onConfirm={doReset}
        body="This clears your history, skills and profile on this device, and restarts setup. It cannot be undone." />
      <ConfirmSheet open={sheet === 'cache'} onClose={close} title="Clear offline data?" tone="neutral" confirmLabel="Clear offline data" onConfirm={doCache}
        body="Cached app files are removed. Your progress is not affected, but the app needs a connection to load next time." />
      <ConfirmSheet open={sheet === 'import'} onClose={() => { close(); setPending(null) }} title="Import data?" confirmLabel="Replace my data" onConfirm={doImport}
        body={`This file has ${pending ? Object.keys(pending).length : 0} saved items. Importing replaces matching data on this device and reloads the app.`} />
      <Sheet open={sheet === 'privacy'} onClose={close} title="Privacy summary">
        <ul className="flex flex-col gap-3 text-body text-fg-2">
          <li><span className="font-semibold text-fg">Recordings never leave your device.</span> Audio is analysed in memory and not uploaded.</li>
          <li><span className="font-semibold text-fg">On this device:</span> profile, progress, history and settings are kept in local storage.</li>
          <li><span className="font-semibold text-fg">In the cloud (only if you sign in):</span> your profile, progress and settings sync to your account. Nothing else.</li>
          <li><span className="font-semibold text-fg">Offline cache:</span> app files are cached so Sonaq works without a connection.</li>
        </ul>
      </Sheet>
    </Group>
  )
}

export function AboutSection() {
  const { toast } = useToast()
  const [lic, setLic] = useState(false)
  const check = async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.()
      if (!reg) { toast('You are on the latest version', 'ok'); return }
      await reg.update()
      toast(reg.waiting || reg.installing ? 'Update found. Reload to apply it.' : 'You are on the latest version', 'ok')
    } catch { toast('Could not check for updates', 'warn') }
  }
  return (
    <Group id="about" title="About" icon={<Info />}>
      <ActionRow icon={<Info />} label="Sonaq" value={`Version ${VERSION}`} onClick={() => toast(`Sonaq ${VERSION}`)} />
      <ActionRow icon={<RefreshCw />} label="Check for updates" onClick={check} />
      <ActionRow icon={<Palette />} label="Brand kit" href="/brand" />
      <ActionRow icon={<Scale />} label="Open-source licenses" onClick={() => setLic(true)} />
      {FEEDBACK_EMAIL && <ActionRow icon={<Mail />} label="Send feedback" href={`mailto:${FEEDBACK_EMAIL}?subject=Sonaq%20feedback`} />}
      <ActionRow icon={<ExternalLink />} label="Sonaq on GitHub" href="https://github.com/1mystic/Sonaq" external />
      <Sheet open={lic} onClose={() => setLic(false)} title="Open-source licenses">
        <ul className="flex flex-col divide-y divide-[var(--color-line)]">
          {LICENSES.map(([n, l]) => (
            <li key={n} className="flex items-center justify-between py-3 text-body"><span>{n}</span><span className="text-meta text-fg-2">{l}</span></li>
          ))}
        </ul>
      </Sheet>
    </Group>
  )
}
