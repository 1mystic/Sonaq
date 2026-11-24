import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Check, CloudOff, Cloud, Loader2, RefreshCw, LogOut } from 'lucide-react'
import { Avatar, Button, Card, Sheet, cn } from '@/ui'
import { useCloud, type CloudStatus } from '@/store/cloud'

const STATUS: Record<Exclude<CloudStatus, 'signed-out'>, { label: string; icon: typeof Check; cls: string }> = {
  synced: { label: 'Synced', icon: Check, cls: 'text-ok' },
  syncing: { label: 'Syncing', icon: Loader2, cls: 'text-fg-2' },
  offline: { label: 'Offline', icon: CloudOff, cls: 'text-near' },
  error: { label: 'Sync error', icon: AlertCircle, cls: 'text-off' },
}

function ago(t: number | null) {
  if (!t) return 'Not synced yet'
  const s = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (s < 10) return 'Last synced just now'
  if (s < 60) return `Last synced ${s}s ago`
  if (s < 3600) return `Last synced ${Math.round(s / 60)} min ago`
  if (s < 86400) return `Last synced ${Math.round(s / 3600)} h ago`
  return `Last synced ${new Date(t).toLocaleDateString()}`
}

export function AccountCard({ className }: { className?: string }) {
  const nav = useNavigate()
  const { user, status, lastSyncedAt, error, syncNow, signOut } = useCloud()
  const [confirm, setConfirm] = useState(false)
  const [clear, setClear] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!user) {
    return (
      <Card variant="hero" className={className}>
        <div className="flex items-start gap-4">
          <span className="surface-2 flex size-12 shrink-0 items-center justify-center rounded-md text-fg"><Cloud className="size-[22px] stroke-[1.75]" aria-hidden /></span>
          <div className="min-w-0">
            <h3 className="text-section font-semibold">Back up &amp; sync your progress</h3>
            <p className="mt-1 text-meta text-fg-2">Keep your streak and skills safe and continue on any device. Sonaq works without an account too.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => nav('/auth?next=/profile')}>Create account</Button>
          <Button variant="surface" onClick={() => nav('/auth?next=/profile')}>Sign in</Button>
        </div>
      </Card>
    )
  }

  const st = STATUS[status === 'signed-out' ? 'synced' : status]
  const Icon = st.icon
  const doSignOut = async () => {
    setBusy(true)
    try { await signOut({ clearLocal: clear }) } finally { setBusy(false); setConfirm(false); setClear(false) }
  }

  return (
    <Card variant="hero" className={className}>
      <div className="flex items-center gap-4">
        <Avatar name={user.name || user.email} src={user.photoURL ?? undefined} size={64} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-section font-semibold">{user.name || 'Your account'}</p>
          <p className="truncate text-meta text-fg-2">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={cn('surface-2 inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-micro', st.cls)} role="status">
              <Icon className={cn('size-3.5', status === 'syncing' && 'animate-spin')} aria-hidden />{st.label}
            </span>
            <span className="text-meta text-fg-2">{ago(lastSyncedAt)}</span>
          </div>
        </div>
      </div>
      {status === 'error' && error && <p className="mt-3 text-meta text-off">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="surface" size="sm" icon={<RefreshCw />} onClick={() => void syncNow()} disabled={status === 'syncing'}>Sync now</Button>
        <Button variant="ghost" size="sm" icon={<LogOut />} onClick={() => setConfirm(true)}>Sign out</Button>
      </div>

      <Sheet open={confirm} onClose={() => !busy && setConfirm(false)} title="Sign out?">
        <p className="text-body text-fg-2">Your data stays safe in your account. You can sign back in anytime.</p>
        <label className="surface-2 mt-4 flex cursor-pointer items-start gap-3 rounded-lg p-4">
          <input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} className="mt-1 size-5 accent-[var(--color-flare)]" />
          <span>
            <span className="block text-body font-semibold">Also remove data from this device</span>
            <span className="block text-meta text-fg-2">Clears local progress, profile and settings. Your cloud copy is kept.</span>
          </span>
        </label>
        <div className="mt-5 flex gap-3">
          <Button variant="surface" full onClick={() => setConfirm(false)} disabled={busy}>Cancel</Button>
          <Button full onClick={() => void doSignOut()} loading={busy}>Sign out</Button>
        </div>
      </Sheet>
    </Card>
  )
}
