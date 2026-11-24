import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Lock, Mail, User as UserIcon, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react'
import { Logo } from '@/brand'
import { Button, Reveal, Screen, SegmentedControl, Stagger, cn } from '@/ui'
import { ensureCloud, useCloud } from '@/store/cloud'
import { useUser } from '@/store/user'

type Mode = 'signin' | 'signup'
type AuthApi = typeof import('@/firebase/auth')

function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

function Field({ icon, trailing, children }: { icon: ReactNode; trailing?: ReactNode; children: ReactNode }) {
  return (
    <div className="field flex h-14 items-center gap-3 rounded-full px-5">
      <span className="text-fg-3 [&>svg]:size-[18px] [&>svg]:stroke-[1.75]" aria-hidden>{icon}</span>
      {children}
      {trailing}
    </div>
  )
}
const inputCls = 'h-full min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-3'

export default function AuthScreen() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const rawNext = params.get('next') ?? '/'
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/'
  const { user } = useCloud()
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState<'email' | 'google' | 'reset' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [api, setApi] = useState<AuthApi | null>(null)

  // Load Firebase lazily and attach the auth listener (also completes redirect sign-ins).
  useEffect(() => {
    let live = true
    void Promise.all([import('@/firebase/auth'), ensureCloud()]).then(([a]) => live && setApi(a)).catch(() => live && setError('Could not reach the sign-in service. Check your connection.'))
    return () => { live = false }
  }, [])

  useEffect(() => { if (user) nav(next, { replace: true }) }, [user, nav, next])

  const leave = () => (window.history.length > 1 ? nav(-1) : nav('/', { replace: true }))

  const run = async (kind: 'email' | 'google' | 'reset', fn: (a: AuthApi) => Promise<void>) => {
    setError(null); setInfo(null); setBusy(kind)
    try {
      const a = api ?? (await import('@/firebase/auth'))
      await ensureCloud()
      await fn(a)
    } catch (e) {
      const a = api ?? (await import('@/firebase/auth'))
      if (!a.isCancelled(e)) setError(a.friendlyError(e))
    } finally { setBusy(null) }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'signup' && password.length < 6) return setError('Choose a password with at least 6 characters.')
    void run('email', async (a) => {
      if (mode === 'signup') {
        const u = await a.signUpEmail(name, email, password)
        if (name.trim() && !useUser.getState().profile.name) useUser.getState().patch({ name: name.trim() })
        void u
      } else await a.signInEmail(email, password)
    })
  }

  const forgot = () => {
    if (!email.trim()) return setError('Enter your email above, then tap "Forgot password?".')
    void run('reset', async (a) => { await a.sendReset(email); setInfo('Check your inbox. We sent a link to reset your password.') })
  }

  const google = () => void run('google', async (a) => { await a.signInWithGoogle() })

  return (
    <Screen width="focus" className="flex flex-col pt-4">
      <button type="button" onClick={leave} aria-label="Go back" className="interactive surface-2 -ml-1 flex size-12 items-center justify-center rounded-md text-fg">
        <ArrowLeft className="size-[22px] stroke-[1.75]" />
      </button>

      <Stagger className="mt-6 flex flex-1 flex-col">
        <Reveal className="flex flex-col items-center text-center">
          <Logo size={44} />
          <h1 className="mt-6 text-title">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mt-2 max-w-[34ch] text-meta text-fg-2">
            {mode === 'signin' ? 'Sign in to sync your practice across devices.' : 'Back up your progress and pick up on any device.'}
          </p>
        </Reveal>

        <Reveal className="mt-8">
          <SegmentedControl<Mode>
            aria-label="Sign in or create account"
            value={mode}
            onChange={(m) => { setMode(m); setError(null); setInfo(null) }}
            options={[{ value: 'signin', label: 'Sign in' }, { value: 'signup', label: 'Create account' }]}
          />
        </Reveal>

        <Reveal className="mt-6">
          <Button variant="white" size="lg" full onClick={google} loading={busy === 'google'} disabled={!!busy} icon={<GoogleG />} className="[&>span]:!stroke-0">
            Continue with Google
          </Button>
        </Reveal>

        <Reveal className="my-6 flex items-center gap-4" aria-hidden>
          <span className="h-px flex-1 bg-line" /><span className="text-micro text-fg-3">OR</span><span className="h-px flex-1 bg-line" />
        </Reveal>

        <Reveal>
          <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
            {mode === 'signup' && (
              <Field icon={<UserIcon />}>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" aria-label="Name" />
              </Field>
            )}
            <Field icon={<Mail />}>
              <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="email" inputMode="email" aria-label="Email" required />
            </Field>
            <Field
              icon={<Lock />}
              trailing={
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="-mr-2 flex size-11 items-center justify-center rounded-full text-fg-2 hover:text-fg">
                  {show ? <EyeOff className="size-[18px] stroke-[1.75]" /> : <Eye className="size-[18px] stroke-[1.75]" />}
                </button>
              }
            >
              <input className={inputCls} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} aria-label="Password" required />
            </Field>

            {mode === 'signin' && (
              <button type="button" onClick={forgot} disabled={!!busy} className="self-end px-2 py-1 text-meta text-fg-2 underline-offset-4 hover:text-fg hover:underline">
                {busy === 'reset' ? 'Sending...' : 'Forgot password?'}
              </button>
            )}

            <div role="status" aria-live="polite" className={cn((error || info) && 'mt-1')}>
              {error && <p className="flex items-start gap-2 rounded-lg bg-[color-mix(in_oklab,var(--color-off)_14%,transparent)] px-4 py-3 text-meta text-fg"><AlertCircle className="mt-0.5 size-4 shrink-0 text-off" aria-hidden />{error}</p>}
              {info && <p className="flex items-start gap-2 rounded-lg bg-[color-mix(in_oklab,var(--color-ok)_14%,transparent)] px-4 py-3 text-meta text-fg"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />{info}</p>}
            </div>

            <Button type="submit" size="lg" full loading={busy === 'email'} disabled={!!busy} className="mt-1">
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </form>
        </Reveal>

        <Reveal className="mt-8 flex flex-col items-center gap-3 text-center">
          <p className="flex max-w-[40ch] items-start gap-2 text-meta text-fg-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Your practice data syncs securely to your account. You can keep using Sonaq without an account.
          </p>
          <Button variant="ghost" onClick={leave}>Continue without account</Button>
        </Reveal>
      </Stagger>
    </Screen>
  )
}
