import { Capacitor } from '@capacitor/core'
import { FirebaseAuthentication } from '@capacitor-firebase/authentication'
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, onAuthStateChanged, sendPasswordResetEmail,
  signInWithCredential, signInWithEmailAndPassword, EmailAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, updatePassword, deleteUser, signInWithPopup, signInWithRedirect, signOut, updateProfile,
  type User,
} from 'firebase/auth'
import { auth } from './index'

export { auth }
export type { User }

export const currentUser = (): User | null => auth.currentUser
export const onAuth = (cb: (u: User | null) => void) => onAuthStateChanged(auth, cb)

export async function signUpEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {})
  return cred.user
}

export async function signInEmail(email: string, password: string) {
  return (await signInWithEmailAndPassword(auth, email.trim(), password)).user
}

export const sendReset = (email: string) => sendPasswordResetEmail(auth, email.trim())
export const signOutUser = async () => {
  await signOut(auth)
  if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut().catch(() => {})
}

/** Resolves with the user, or null when a redirect flow started (page will reload). */
export async function signInWithGoogle(): Promise<User | null> {
  if (Capacitor.isNativePlatform()) {
    const res = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true })
    const idToken = res.credential?.idToken
    if (!idToken) throw Object.assign(new Error('no token'), { code: 'auth/missing-token' })
    const cred = GoogleAuthProvider.credential(idToken, res.credential?.accessToken)
    return (await signInWithCredential(auth, cred)).user
  }
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    return (await signInWithPopup(auth, provider)).user
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
      return null
    }
    throw e
  }
}

export type ProviderId = 'password' | 'google.com' | 'unknown'
export function providerOf(u: User | null = auth.currentUser): ProviderId {
  const ids = u?.providerData.map((p) => p.providerId) ?? []
  if (ids.includes('google.com')) return 'google.com'
  if (ids.includes('password')) return 'password'
  return 'unknown'
}

/** Typed error: the UI should prompt for the password then call reauthWithPassword() and retry. */
export class NeedsPasswordError extends Error {
  code = 'auth/needs-password'
  constructor() { super('Please confirm your password to continue.') }
}

export async function updateDisplayName(name: string) {
  if (!auth.currentUser) throw Object.assign(new Error('signed out'), { code: 'auth/no-user' })
  await updateProfile(auth.currentUser, { displayName: name.trim() })
}

export async function reauthWithPassword(password: string) {
  const u = auth.currentUser
  if (!u?.email) throw Object.assign(new Error('signed out'), { code: 'auth/no-user' })
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password))
}

export async function reauthWithGoogle() {
  const u = auth.currentUser
  if (!u) throw Object.assign(new Error('signed out'), { code: 'auth/no-user' })
  if (Capacitor.isNativePlatform()) {
    const res = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true })
    const idToken = res.credential?.idToken
    if (!idToken) throw Object.assign(new Error('no token'), { code: 'auth/missing-token' })
    await reauthenticateWithCredential(u, GoogleAuthProvider.credential(idToken, res.credential?.accessToken))
  } else {
    await reauthenticateWithPopup(u, new GoogleAuthProvider())
  }
}

/** Email accounts only. Verifies the current password first. */
export async function changePassword(current: string, next: string) {
  if (providerOf() !== 'password') throw Object.assign(new Error('Password is managed by Google.'), { code: 'auth/not-password-account' })
  await reauthWithPassword(current)
  await updatePassword(auth.currentUser!, next)
}

/** Deletes the auth user, re-authenticating when needed. Google re-auths itself; email throws NeedsPasswordError. */
export async function deleteAuthUser() {
  const u = auth.currentUser
  if (!u) return
  try {
    await deleteUser(u)
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e
    if (providerOf(u) === 'google.com') await reauthWithGoogle()
    else throw new NeedsPasswordError()
    await deleteUser(auth.currentUser!)
  }
}

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password do not match. Try again or reset your password.',
  'auth/wrong-password': 'That email and password do not match. Try again or reset your password.',
  'auth/user-not-found': 'We could not find an account with that email.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/missing-email': 'Enter your email address.',
  'auth/missing-password': 'Enter your password.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in instead.',
  'auth/weak-password': 'Choose a stronger password (at least 6 characters).',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/cancelled-popup-request': 'Sign-in was cancelled.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/account-exists-with-different-credential': 'This email is registered with another sign-in method.',
  'auth/unauthorized-domain': 'Sign-in is not enabled for this address yet.',
  'auth/requires-recent-login': 'Please sign in again to confirm this change.',
  'auth/needs-password': 'Please confirm your password to continue.',
  'auth/not-password-account': 'Your password is managed by Google.',
  'auth/missing-token': 'Google did not return a sign-in token. Please try again.',
}

/** True when the error is just the user backing out (no message needed). */
export function isCancelled(e: unknown): boolean {
  const code = (e as { code?: string; message?: string })?.code ?? ''
  const msg = (e as { message?: string })?.message ?? ''
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || /cancel/i.test(msg) && !code.startsWith('auth/network')
}

export function friendlyError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  return MESSAGES[code] ?? 'Something went wrong. Please try again.'
}
