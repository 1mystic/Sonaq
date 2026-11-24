/* Adapter for the firebase-integration agent's modules. Everything is optional: if the
   modules are missing, `available` is false and the UI falls back to "Sign in to sync". */
import { useEffect, useState, type ComponentType } from 'react'

export interface CloudUser {
  displayName?: string | null
  email?: string | null
  providerData?: { providerId: string }[]
  providerId?: 'password' | 'google.com' | 'unknown' | string
}
export interface CloudValue {
  user?: CloudUser | null
  status?: string
  lastSyncedAt?: number | null
  syncNow?: () => Promise<unknown> | unknown
  signOut?: () => Promise<unknown> | unknown
  deleteAccount?: (o: { clearLocal: boolean; password?: string }) => Promise<unknown>
  reauthWithPassword?: (pw: string) => Promise<unknown>
  updateDisplayName?: (n: string) => Promise<unknown>
  changePassword?: (current: string, next: string) => Promise<unknown>
}

// import.meta.glob tolerates files that do not exist yet (unlike a literal dynamic import).
const cloudMods = import.meta.glob('../../store/cloud.{ts,tsx}')
const cardMods = import.meta.glob('../auth/AccountCard.tsx')

type UseCloud = () => CloudValue
let cloudHook: UseCloud | null = null
let cardComp: ComponentType | null = null
let loaded = false

async function load() {
  if (loaded) return
  loaded = true
  try {
    const f = Object.values(cloudMods)[0]
    if (f) cloudHook = ((await f()) as { useCloud?: UseCloud }).useCloud ?? null
  } catch { /* unavailable */ }
  try {
    const f = Object.values(cardMods)[0]
    if (f) cardComp = ((await f()) as { AccountCard?: ComponentType }).AccountCard ?? null
  } catch { /* unavailable */ }
}

/** Renders nothing; calls the real hook once loaded and reports its value upward. */
function Bridge({ hook, onValue }: { hook: UseCloud; onValue: (v: CloudValue) => void }) {
  const v = hook()
  useEffect(() => { onValue(v) })
  return null
}

export function useAccount() {
  const [ready, setReady] = useState(loaded && (!!cloudHook || !!cardComp))
  const [value, setValue] = useState<CloudValue>({})
  useEffect(() => {
    let live = true
    void load().then(() => live && setReady(true))
    return () => { live = false }
  }, [])
  const bridge = ready && cloudHook ? <Bridge hook={cloudHook} onValue={setValue} /> : null
  return {
    cloud: value,
    available: !!cloudHook,
    signedIn: !!value.user,
    isPasswordUser: value.user?.providerId === 'password' || !!value.user?.providerData?.some((p) => p.providerId === 'password'),
    Card: cardComp,
    bridge,
  }
}
