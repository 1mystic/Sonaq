/**
 * Cloud sync engine (optional account). Firebase is loaded lazily; the app works fully offline and signed out.
 *
 * Firestore layout:
 *   users/{uid}               { profile, settings, meta:{updatedAt, profileAt, settingsAt, appVersion} }
 *   users/{uid}/data/progress { skills, restUntil, trackStartedAt, trackId, todaySession, history (latest 500), updatedAt }
 *   users/{uid}/data/learn    { completedLessons, quizScores, updatedAt }
 *   users/{uid}/data/keys     { done, songs, labels, updatedAt }
 */
import { create } from 'zustand'
import { useUser, normalizeProfile } from './user'
import { useProgress } from './progress'
import { useSettings, DEFAULT_SETTINGS } from './settings'
import { useLearn } from '@/screens/explore/learnStore'
import { useKeys } from '@/screens/keys/store'
import type { ExerciseResult, SkillState, DailySession } from '@/types'

export type CloudStatus = 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error'
export interface CloudUser { uid: string; name: string; email: string; photoURL: string | null; providerId: 'password' | 'google.com' | 'unknown' }

const APP_VERSION = '1.0.0'
const REMOTE_HISTORY_CAP = 500
const DEBOUNCE_MS = 3000
const HINT_KEY = 'sonaq-cloud-hint'
const META_KEY = 'sonaq-cloud-meta'

interface Meta { profileAt: number; settingsAt: number }
const readMeta = (): Meta => { try { return { profileAt: 0, settingsAt: 0, ...JSON.parse(localStorage.getItem(META_KEY) ?? '{}') } } catch { return { profileAt: 0, settingsAt: 0 } } }
const writeMeta = (m: Meta) => { try { localStorage.setItem(META_KEY, JSON.stringify(m)) } catch { /* ignore */ } }

interface CloudState {
  user: CloudUser | null
  status: CloudStatus
  lastSyncedAt: number | null
  error: string | null
  syncNow: () => Promise<void>
  /** Signs out. `clearLocal` also removes progress/profile/settings from this device. */
  signOut: (opts?: { clearLocal?: boolean }) => Promise<void>
  /** Deletes cloud data + the account. Rejects with NeedsPasswordError for email accounts that need a password. */
  deleteAccount: (opts?: { clearLocal?: boolean; password?: string }) => Promise<void>
  updateDisplayName: (name: string) => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
  reauthWithPassword: (password: string) => Promise<void>
}

type Fb = typeof import('firebase/firestore')
type AuthMod = typeof import('@/firebase/auth')
let fs: Fb | null = null
let authMod: AuthMod | null = null
let dbRef: import('firebase/firestore').Firestore | null = null

let applying = false
let started = false
let unsubs: Array<() => void> = []
let timer: ReturnType<typeof setTimeout> | null = null
let lastSig = ''

const j = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? null))

/* ---------------- merge helpers (pure) ---------------- */
function mergeSkills(a: SkillState[] = [], b: SkillState[] = []): SkillState[] {
  const map = new Map<string, SkillState>()
  for (const s of [...a, ...b]) {
    const cur = map.get(s.skill)
    if (!cur) { map.set(s.skill, { ...s }); continue }
    const win = s.sessions > cur.sessions ? s : cur
    map.set(s.skill, { ...win, sessions: Math.max(s.sessions, cur.sessions), lastPracticed: Math.max(s.lastPracticed ?? 0, cur.lastPracticed ?? 0) || undefined })
  }
  return [...map.values()]
}
function mergeHistory(a: ExerciseResult[] = [], b: ExerciseResult[] = []): ExerciseResult[] {
  const map = new Map<string, ExerciseResult>()
  for (const r of [...a, ...b]) map.set(`${r.exerciseId}|${r.at}`, r)
  return [...map.values()].sort((x, y) => x.at - y.at)
}
const maxRec = (a: Record<string, number> = {}, b: Record<string, number> = {}) => {
  const out: Record<string, number> = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v)
  return out
}
const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]
function mergeToday(a: DailySession | null | undefined, b: DailySession | null | undefined): DailySession | null {
  if (!a || !b) return a ?? b ?? null
  if (a.date !== b.date) return a.date > b.date ? a : b
  const completed = union(a.completed, b.completed)
  return { ...(b.completed.length > a.completed.length ? b : a), completed }
}

interface ProgressDoc { skills: SkillState[]; history: ExerciseResult[]; restUntil: Record<string, number>; trackStartedAt: number; trackId?: string; todaySession: DailySession | null }
function mergeProgress(l: ProgressDoc, r: Partial<ProgressDoc>): ProgressDoc {
  const starts = [l.trackStartedAt, r.trackStartedAt ?? 0].filter((n) => n > 0)
  return {
    skills: mergeSkills(l.skills, r.skills),
    history: mergeHistory(l.history, r.history),
    restUntil: maxRec(l.restUntil, r.restUntil),
    trackStartedAt: starts.length ? Math.min(...starts) : 0,
    trackId: l.trackId ?? r.trackId,
    todaySession: mergeToday(l.todaySession, r.todaySession),
  }
}

/* ---------------- local snapshot / apply ---------------- */
const localProgress = (): ProgressDoc => {
  const s = useProgress.getState()
  return { skills: s.skills, history: s.history, restUntil: s.restUntil as Record<string, number>, trackStartedAt: s.trackStartedAt, trackId: s.trackId, todaySession: s.todaySession }
}
const localSettings = () => {
  const { set: _s, reset: _r, ...data } = useSettings.getState()
  void _s; void _r
  return data
}
const localLearn = () => { const s = useLearn.getState(); return { completedLessons: s.completedLessons, quizScores: s.quizScores } }
const localKeys = () => { const s = useKeys.getState(); return { done: s.done, songs: s.songs, labels: s.labels } }

function withApplying(fn: () => void) { applying = true; try { fn() } finally { applying = false } }

interface Remote { root?: Record<string, any>; progress?: Record<string, any>; learn?: Record<string, any>; keys?: Record<string, any> } // eslint-disable-line @typescript-eslint/no-explicit-any

/** Merge remote into local, apply to stores. Returns the merged payload. */
function mergeAndApply(remote: Remote) {
  const meta = readMeta()
  const rm = (remote.root?.meta ?? {}) as { profileAt?: number; settingsAt?: number }
  const lp = useUser.getState().profile
  let profile = lp
  let profileAt = meta.profileAt
  if (remote.root?.profile) {
    const remoteNewer = (rm.profileAt ?? 0) > meta.profileAt
    if ((!lp.onboarded && remote.root.profile.onboarded) || remoteNewer) { profile = { ...lp, ...remote.root.profile }; profileAt = rm.profileAt ?? profileAt }
  }
  let settings = localSettings()
  let settingsAt = meta.settingsAt
  if (remote.root?.settings && (rm.settingsAt ?? 0) > meta.settingsAt) { settings = { ...DEFAULT_SETTINGS, ...remote.root.settings }; settingsAt = rm.settingsAt ?? settingsAt }
  const progress = mergeProgress(localProgress(), remote.progress ?? {})
  const learn = { completedLessons: union(useLearn.getState().completedLessons, remote.learn?.completedLessons), quizScores: maxRec(useLearn.getState().quizScores, remote.learn?.quizScores) }
  const kl = localKeys()
  const keys = { done: maxRec(kl.done, remote.keys?.done), songs: maxRec(kl.songs, remote.keys?.songs), labels: kl.labels }

  withApplying(() => {
    if (JSON.stringify(profile) !== JSON.stringify(lp)) useUser.setState({ profile: normalizeProfile(profile) })
    if (JSON.stringify(settings) !== JSON.stringify(localSettings())) useSettings.setState(settings)
    if (JSON.stringify(progress) !== JSON.stringify(localProgress())) useProgress.setState(progress as never)
    if (JSON.stringify(learn) !== JSON.stringify(localLearn())) useLearn.setState(learn)
    if (JSON.stringify(keys) !== JSON.stringify(localKeys())) useKeys.setState(keys)
  })
  writeMeta({ profileAt, settingsAt })
}

/* ---------------- Firestore I/O ---------------- */
const uidNow = () => useCloudStore.getState().user?.uid ?? null

function payload() {
  const meta = readMeta()
  const now = Date.now()
  const p = localProgress()
  return {
    root: { profile: j(useUser.getState().profile), settings: j(localSettings()), meta: { updatedAt: now, profileAt: meta.profileAt || now, settingsAt: meta.settingsAt || now, appVersion: APP_VERSION } },
    progress: { ...j({ ...p, history: p.history.slice(-REMOTE_HISTORY_CAP) }), updatedAt: now },
    learn: { ...j(localLearn()), updatedAt: now },
    keys: { ...j(localKeys()), updatedAt: now },
  }
}

function setStatus(status: CloudStatus, error: string | null = null) {
  useCloudStore.setState((s) => ({ status, error, lastSyncedAt: status === 'synced' ? Date.now() : s.lastSyncedAt }))
}

async function push() {
  const uid = uidNow()
  if (!uid || !fs || !dbRef) return
  const pl = payload()
  const sig = JSON.stringify([pl.root.profile, pl.root.settings, pl.progress.skills, pl.progress.history, pl.progress.restUntil, pl.progress.todaySession, pl.learn.completedLessons, pl.learn.quizScores, pl.keys.done, pl.keys.songs, pl.keys.labels])
  if (sig === lastSig) { if (useCloudStore.getState().status === 'syncing') setStatus('synced'); return }
  const { doc, writeBatch } = fs
  const b = writeBatch(dbRef)
  b.set(doc(dbRef, 'users', uid), pl.root)
  b.set(doc(dbRef, 'users', uid, 'data', 'progress'), pl.progress)
  b.set(doc(dbRef, 'users', uid, 'data', 'learn'), pl.learn)
  b.set(doc(dbRef, 'users', uid, 'data', 'keys'), pl.keys)
  const done = b.commit().then(() => { lastSig = sig; if (uidNow() === uid) setStatus('synced') })
  if (!navigator.onLine) { setStatus('offline'); done.catch(() => {}); return }
  try { await done } catch (e) { setStatus(navigator.onLine ? 'error' : 'offline', (e as Error).message) }
}

function schedulePush() {
  if (!uidNow() || applying) return
  if (timer) clearTimeout(timer)
  setStatus(navigator.onLine ? 'syncing' : 'offline')
  timer = setTimeout(() => { timer = null; void push() }, DEBOUNCE_MS)
}

async function pullAll(uid: string): Promise<Remote & { exists: boolean }> {
  const { doc, getDoc } = fs!
  const d = dbRef!
  const [root, progress, learn, keys] = await Promise.all([
    getDoc(doc(d, 'users', uid)), getDoc(doc(d, 'users', uid, 'data', 'progress')),
    getDoc(doc(d, 'users', uid, 'data', 'learn')), getDoc(doc(d, 'users', uid, 'data', 'keys')),
  ])
  return { exists: root.exists(), root: root.data(), progress: progress.data(), learn: learn.data(), keys: keys.data() }
}

function listen(uid: string) {
  const { doc, onSnapshot } = fs!
  const d = dbRef!
  const remote: Remote = {}
  const handle = (k: keyof Remote) => (snap: import('firebase/firestore').DocumentSnapshot) => {
    remote[k] = snap.data()
    if (snap.metadata.hasPendingWrites || uidNow() !== uid) return // our own echo
    if (!remote.root) return
    mergeAndApply(remote)
    // If merge produced something remote lacks (e.g. offline edits), push it back.
    schedulePush()
  }
  const paths: Array<[keyof Remote, string[]]> = [['root', []], ['progress', ['data', 'progress']], ['learn', ['data', 'learn']], ['keys', ['data', 'keys']]]
  unsubs = paths.map(([k, p]) => onSnapshot(doc(d, 'users', uid, ...p), handle(k), () => {}))
}

function stopListening() { unsubs.forEach((u) => u()); unsubs = []; if (timer) { clearTimeout(timer); timer = null } }

async function runInitialSync(uid: string) {
  setStatus('syncing')
  try {
    const remote = await pullAll(uid)
    if (uidNow() !== uid) return
    if (remote.exists) mergeAndApply(remote)
    lastSig = ''
    await push() // first upload, or write merged result back
    if (uidNow() !== uid) return
    stopListening()
    listen(uid)
  } catch (e) {
    setStatus(navigator.onLine ? 'error' : 'offline', (e as Error).message)
    if (uidNow() === uid && !unsubs.length) listen(uid)
  }
}

async function loadFirebase() {
  if (authMod && fs) return
  const [a, f, i] = await Promise.all([import('@/firebase/auth'), import('firebase/firestore'), import('@/firebase')])
  authMod = a; fs = f; dbRef = i.db
}

/* ---------------- public store ---------------- */
function clearLocalData() {
  withApplying(() => {
    useProgress.getState().resetProgress()
    useUser.getState().reset()
    useSettings.getState().reset()
    useLearn.getState().reset()
    useKeys.getState().reset()
  })
  writeMeta({ profileAt: 0, settingsAt: 0 })
}

async function deleteRemote(uid: string) {
  const { doc, collection, getDocs, deleteDoc, writeBatch } = fs!
  const d = dbRef!
  const b = writeBatch(d)
  for (const sub of ['data', 'history']) (await getDocs(collection(d, 'users', uid, sub))).forEach((s) => b.delete(s.ref))
  b.delete(doc(d, 'users', uid))
  await b.commit().catch(async () => { await deleteDoc(doc(d, 'users', uid)) })
}

export const useCloudStore = create<CloudState>()(() => ({
  user: null,
  status: 'signed-out',
  lastSyncedAt: null,
  error: null,
  syncNow: async () => {
    const u = uidNow()
    if (!u) return
    if (timer) { clearTimeout(timer); timer = null }
    await runInitialSync(u)
  },
  signOut: async (opts) => {
    stopListening()
    await authMod?.signOutUser()
    try { localStorage.removeItem(HINT_KEY) } catch { /* ignore */ }
    lastSig = ''
    useCloudStore.setState({ user: null, status: 'signed-out', error: null, lastSyncedAt: null })
    if (opts?.clearLocal) clearLocalData()
  },
  deleteAccount: async ({ clearLocal = false, password } = {}) => {
    await loadFirebase()
    const a = authMod!
    const u = a.currentUser()
    if (!u) return
    // Re-authenticate BEFORE deleting data so a failure cannot leave a half-deleted account.
    if (a.providerOf(u) === 'password') {
      if (password) await a.reauthWithPassword(password)
      else if (Date.now() - Date.parse(u.metadata.lastSignInTime ?? '0') > 4 * 60_000) throw new a.NeedsPasswordError()
    } else if (a.providerOf(u) === 'google.com' && Date.now() - Date.parse(u.metadata.lastSignInTime ?? '0') > 4 * 60_000) {
      await a.reauthWithGoogle()
    }
    stopListening()
    await deleteRemote(u.uid)
    await a.deleteAuthUser()
    try { localStorage.removeItem(HINT_KEY) } catch { /* ignore */ }
    lastSig = ''
    useCloudStore.setState({ user: null, status: 'signed-out', error: null, lastSyncedAt: null })
    if (clearLocal) clearLocalData()
  },
  updateDisplayName: async (name) => {
    await loadFirebase()
    await authMod!.updateDisplayName(name)
    const u = authMod!.currentUser()
    if (u) useCloudStore.setState((s) => (s.user ? { user: { ...s.user, name: u.displayName ?? name } } : s))
    useUser.getState().patch({ name: name.trim() })
  },
  changePassword: async (current, next) => { await loadFirebase(); await authMod!.changePassword(current, next) },
  reauthWithPassword: async (password) => { await loadFirebase(); await authMod!.reauthWithPassword(password) },
}))

/** Hook for UI. */
export const useCloud = () => useCloudStore()

function toCloudUser(u: import('firebase/auth').User, a: AuthMod): CloudUser {
  return { uid: u.uid, name: u.displayName ?? '', email: u.email ?? '', photoURL: u.photoURL, providerId: a.providerOf(u) }
}

/**
 * Call once at app start. Cheap: Firebase is only loaded when a previous session exists
 * (or when the auth screen calls this after loading it).
 */
export function initCloudSync() {
  if (started) return
  started = true
  // Track edit times and push on change (ignored while applying remote data or signed out).
  useUser.subscribe(() => { if (applying) return; writeMeta({ ...readMeta(), profileAt: Date.now() }); schedulePush() })
  useSettings.subscribe(() => { if (applying) return; writeMeta({ ...readMeta(), settingsAt: Date.now() }); schedulePush() })
  useProgress.subscribe(schedulePush)
  useLearn.subscribe(schedulePush)
  useKeys.subscribe(schedulePush)
  window.addEventListener('online', () => { if (uidNow()) void useCloudStore.getState().syncNow() })
  window.addEventListener('offline', () => { if (uidNow()) setStatus('offline') })

  let hinted = false
  try { hinted = !!localStorage.getItem(HINT_KEY) } catch { /* ignore */ }
  if (hinted) {
    const run = () => void bootAuth().catch(() => setStatus('error'))
    if ('requestIdleCallback' in window) (window as Window).requestIdleCallback(run, { timeout: 2500 }); else setTimeout(run, 800)
  }
}

let bootP: Promise<void> | null = null
function bootAuth() {
  bootP ??= (async () => {
    await loadFirebase()
    authMod!.onAuth((u) => {
      if (!u) { if (uidNow()) { stopListening(); useCloudStore.setState({ user: null, status: 'signed-out' }) } return }
      const prev = uidNow()
      useCloudStore.setState({ user: toCloudUser(u, authMod!) })
      try { localStorage.setItem(HINT_KEY, '1') } catch { /* ignore */ }
      if (prev !== u.uid) void runInitialSync(u.uid)
    })
  })()
  return bootP
}

/** Used by the auth screen: make sure the Firebase auth listener is attached (idempotent). */
export async function ensureCloud() {
  initCloudSync()
  await bootAuth()
}
