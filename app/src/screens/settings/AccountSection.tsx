import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Cloud, KeyRound, LogOut, Pencil, RefreshCw, Trash2, UserRound } from 'lucide-react'
import { Button, Card, Sheet, ToggleSwitch, useToast } from '@/ui'
import { ActionRow, ConfirmSheet, Group, Row, TextField, sonaqKeys } from './parts'
import type { useAccount } from './account'

type Acc = ReturnType<typeof useAccount>
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')
const needsReauth = (e: unknown) => /requires-recent-login/i.test(String((e as { code?: string })?.code ?? '') + msg(e))

function wipeLocalAndReload() {
  sonaqKeys().forEach((k) => localStorage.removeItem(k))
  location.assign('/')
}

export function AccountSection({ acc }: { acc: Acc }) {
  const { cloud, signedIn, isPasswordUser, Card: AccountCard } = acc
  const { toast } = useToast()
  const [sheet, setSheet] = useState<'name' | 'password' | 'delete' | 'local' | 'signout' | null>(null)
  const close = () => setSheet(null)

  const [name, setName] = useState('')
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [typed, setTyped] = useState('')
  const [eraseLocal, setEraseLocal] = useState(false)
  const [reauth, setReauth] = useState(false)
  const [pw, setPw] = useState('')

  const open = (s: typeof sheet) => { setErr(''); setCur(''); setNext(''); setPw(''); setTyped(''); setReauth(false); setEraseLocal(false); setName(cloud.user?.displayName ?? ''); setSheet(s) }

  const guard = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setErr('')
    try { await fn(); toast(ok, 'ok'); close() } catch (e) { setErr(msg(e)) } finally { setBusy(false) }
  }

  const doDelete = async () => {
    if (!cloud.deleteAccount) return
    setBusy(true); setErr('')
    try {
      if (reauth && pw && cloud.reauthWithPassword) await cloud.reauthWithPassword(pw)
      await cloud.deleteAccount({ clearLocal: eraseLocal })
      toast('Account deleted', 'ok')
      close()
    } catch (e) {
      if (needsReauth(e) && isPasswordUser) { setReauth(true); setErr('For your security, enter your password to continue.') }
      else setErr(msg(e))
    } finally { setBusy(false) }
  }

  return (
    <Group id="account" title="Account" icon={<UserRound />}>
      {!signedIn ? (
        <>
          <div className="p-4">
            {AccountCard ? <AccountCard /> : (
              <Card variant="glow" className="flex flex-col items-start gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-sm surface-2 text-fg-2"><Cloud className="size-5" aria-hidden /></span>
                <div>
                  <p className="text-body font-semibold">Sign in to sync</p>
                  <p className="mt-0.5 text-meta text-fg-2">Back up your progress and pick up on any device. Practice works without an account.</p>
                </div>
                <Link to="/auth" className="interactive-accent inline-flex h-12 items-center rounded-full bg-accent px-5 text-body font-semibold text-on-accent shadow-glow">Sign in or create account</Link>
              </Card>
            )}
          </div>
          <ActionRow icon={<Trash2 />} label="Delete local data" desc="Erase everything Sonaq stored on this device" danger onClick={() => open('local')} />
        </>
      ) : (
        <>
          {AccountCard && <div className="p-4"><AccountCard /></div>}
          {!AccountCard && <Row label={cloud.user?.displayName || cloud.user?.email || 'Signed in'} desc={cloud.user?.email ?? undefined} />}
          {cloud.syncNow && (
            <Row label="Sync now" desc={cloud.lastSyncedAt ? `Last synced ${new Date(cloud.lastSyncedAt).toLocaleString()}` : 'Not synced yet'}>
              <Button size="sm" variant="surface" icon={<RefreshCw />} onClick={async () => { try { await cloud.syncNow?.(); toast('Synced', 'ok') } catch (e) { toast(msg(e), 'warn') } }}>Sync</Button>
            </Row>
          )}
          {cloud.updateDisplayName && <ActionRow icon={<Pencil />} label="Display name" value={cloud.user?.displayName ?? ''} onClick={() => open('name')} />}
          {isPasswordUser && cloud.changePassword && <ActionRow icon={<KeyRound />} label="Change password" onClick={() => open('password')} />}
          <ActionRow icon={<LogOut />} label="Sign out" desc="Your data stays on this device" onClick={() => open('signout')} />
          <div className="bg-[color-mix(in_oklab,var(--color-off)_6%,transparent)]">
            <ActionRow icon={<Trash2 />} label="Delete account" desc="Permanently remove your account and cloud data" danger onClick={() => open('delete')} />
          </div>
        </>
      )}

      <Sheet open={sheet === 'name'} onClose={close} title="Display name">
        <TextField label="Name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
        {err && <p role="alert" className="mt-3 text-meta text-off">{err}</p>}
        <Button className="mt-5" full loading={busy} disabled={!name.trim()} onClick={() => guard(() => cloud.updateDisplayName!(name.trim()), 'Name updated')}>Save</Button>
      </Sheet>

      <Sheet open={sheet === 'password'} onClose={close} title="Change password">
        <div className="flex flex-col gap-3">
          <TextField label="Current password" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
          <TextField label="New password (8+ characters)" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
        {err && <p role="alert" className="mt-3 text-meta text-off">{err}</p>}
        <Button className="mt-5" full loading={busy} disabled={!cur || next.length < 8} onClick={() => guard(async () => { await cloud.reauthWithPassword?.(cur); await cloud.changePassword!(next) }, 'Password changed')}>Update password</Button>
      </Sheet>

      <ConfirmSheet open={sheet === 'signout'} onClose={close} title="Sign out?" tone="neutral" confirmLabel="Sign out"
        body="You can sign back in any time. Progress on this device is kept."
        onConfirm={async () => { try { await cloud.signOut?.(); toast('Signed out', 'ok'); close() } catch (e) { toast(msg(e), 'warn') } }} />

      <Sheet open={sheet === 'delete'} onClose={close} title="Delete account">
        <p className="text-body text-fg-2">This permanently deletes your account and synced data. It cannot be undone.</p>
        <div className="mt-4 flex flex-col gap-3">
          <TextField label='Type DELETE to confirm' value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" />
          <div className="flex items-center justify-between gap-3">
            <span className="text-body">Also erase this device's data</span>
            <ToggleSwitch checked={eraseLocal} onChange={setEraseLocal} label="Also erase this device's data" />
          </div>
          {(reauth || (isPasswordUser && pw)) && <TextField label="Password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />}
        </div>
        {err && <p role="alert" className="mt-3 text-meta text-off">{err}</p>}
        <div className="mt-5 flex flex-col gap-3">
          <Button full variant="white" loading={busy} disabled={typed !== 'DELETE' || (reauth && !pw)} onClick={doDelete}>{busy ? 'Deleting' : 'Delete account'}</Button>
          <Button full variant="surface" onClick={close}>Cancel</Button>
        </div>
      </Sheet>

      <ConfirmSheet open={sheet === 'local'} onClose={close} title="Delete local data?"
        body="This erases your profile, progress and settings on this device, then restarts the app. It cannot be undone."
        confirmLabel="Delete local data" onConfirm={() => { toast('Local data deleted', 'ok'); setTimeout(wipeLocalAndReload, 400) }} />
    </Group>
  )
}
