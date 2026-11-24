import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, User as UserIcon, ShieldCheck, AlertCircle, CheckCircle2, CloudUpload, Flame, LockKeyhole } from 'lucide-react'
import { Logo, LogoMark, Wordmark } from '@/brand'
import { BackButton, Button, Reveal, SegmentedControl, Stagger, cn } from '@/ui'
import { hasInAppHistory } from '@/ui/backNav'
import { PitchDemo } from '@/screens/landing/PitchDemo'
import { ensureCloud, useCloud } from '@/store/cloud'
import { useUser } from '@/store/user'

const BENEFITS = [
  { icon: CloudUpload, title: 'Sync across devices', body: 'Pick up your plan on your phone, tablet or laptop.' },
  { icon: Flame, title: 'Keep your streak safe', body: 'Progress and skill levels are backed up automatically.' },
  { icon: LockKeyhole, title: 'Your audio stays yours', body: 'Recordings are never uploaded. Only progress syncs.' },
]

function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-[#0C0D11] text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_20%_0%,rgb(216_173_140/0.28),transparent_70%),radial-gradient(50%_40%_at_90%_100%,rgb(216_173_140/0.14),transparent_70%)]" aria-hidden />
      <span className="relative inline-flex items-center gap-3"><LogoMark size={44} /><Wordmark size={26} className="text-white" /></span>
      <div className="relative">
        <h2 className="max-w-[16ch] text-[2.75rem] leading-[1.04] font-bold tracking-[-0.035em] xl:text-[3.25rem]">Train the <span className="text-accent italic">voice</span> that moves you.</h2>
        <p className="mt-4 max-w-[44ch] text-[1.0625rem] text-white/65">A free account keeps your daily plan and progress with you everywhere.</p>
        <ul className="mt-8 flex max-w-[460px] flex-col gap-5">
          {BENEFITS.map((b) => (
            <li key={b.title} className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-[rgb(216_173_140/0.4)] bg-[rgb(216_173_140/0.12)] text-[#D8AD8C]" aria-hidden><b.icon size={22} strokeWidth={1.75} /></span>
              <span><span className="block font-semibold">{b.title}</span><span className="text-meta mt-0.5 block text-white/60">{b.body}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative max-w-[520px] rounded-2xl border border-white/10 bg-white/5 p-2 shadow-e3"><PitchDemo height={150} /></div>
    </aside>
  )
}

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

function Field({ id, label, icon, trailing, children }: { id: string; label: string; icon: ReactNode; trailing?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-meta text-fg-2 px-1 font-medium">{label}</label>
      <div className="field flex h-14 items-center gap-3 rounded-full px-5">
        <span className="text-fg-3 [&>svg]:size-[18px] [&>svg]:stroke-[1.75]" aria-hidden>{icon}</span>
        {children}
        {trailing}
      </div>
    </div>
  )
}
const inputCls = 'h-full min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-3'

export default function AuthScreen() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const rawNext = params.get('next') ?? '/'
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/'
  const { user, status } = useCloud()
  const onboarded = useUser((s) => s.profile.onboarded)
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'signin')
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

  // After sign-in, wait briefly for the cloud profile to arrive, then go Home (onboarded) or to onboarding.
  const [grace, setGrace] = useState(false)
  useEffect(() => { if (!user) return; const t = window.setTimeout(() => setGrace(true), 3500); return () => window.clearTimeout(t) }, [user])
  useEffect(() => {
    if (!user || (status === 'syncing' && !grace)) return
    const dest = onboarded ? (next === '/onboarding' ? '/' : next) : next === '/' ? '/onboarding' : next
    nav(dest, { replace: true })
  }, [user, status, grace, onboarded, next, nav])

  const leave = () => (hasInAppHistory() ? nav(-1) : nav(onboarded ? '/' : '/welcome', { replace: true }))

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
    if (!email.trim() || !password) return setError('Enter your email and password.')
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
    <div className="bg-app min-h-dvh lg:grid lg:grid-cols-2">
      <BrandPanel />
      <main className="safe-top flex min-h-dvh flex-col px-5 pb-12 md:px-8 lg:px-12 lg:pt-8">
        <div className="flex h-14 items-center lg:h-16"><BackButton onClick={leave} /></div>

        <Stagger className="mx-auto mt-4 flex w-full max-w-[440px] flex-1 flex-col lg:mt-8 lg:justify-center">
          <Reveal className="flex flex-col items-center text-center">
            <Logo size={44} className="lg:hidden" />
            <h1 className="text-title mt-6 lg:mt-0 lg:text-[2rem]">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
            <p className="text-meta text-fg-2 mt-2 max-w-[34ch]">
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
            <form onSubmit={submit} className="flex flex-col gap-4" noValidate aria-label={mode === 'signin' ? 'Sign in with email' : 'Create account with email'}>
              {mode === 'signup' && (
                <Field id="auth-name" label="Name" icon={<UserIcon />}>
                  <input id="auth-name" name="name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
                </Field>
              )}
              <Field id="auth-email" label="Email" icon={<Mail />}>
                <input id="auth-email" name="email" className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required aria-invalid={!!error || undefined} aria-describedby={error ? 'auth-error' : undefined} />
              </Field>
              <Field
                id="auth-password"
                label="Password"
                icon={<Lock />}
                trailing={
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="text-fg-2 hover:text-fg -mr-2 flex size-11 items-center justify-center rounded-full">
                    {show ? <EyeOff className="size-[18px] stroke-[1.75]" /> : <Eye className="size-[18px] stroke-[1.75]" />}
                  </button>
                }
              >
                <input id="auth-password" name="password" className={inputCls} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 6 : undefined} aria-invalid={!!error || undefined} aria-describedby={error ? 'auth-error' : undefined} />
              </Field>

              {mode === 'signin' && (
                <button type="button" onClick={forgot} disabled={!!busy} className="text-meta text-fg-2 hover:text-fg -mt-1 self-end px-2 py-1 underline-offset-4 hover:underline">
                  {busy === 'reset' ? 'Sending...' : 'Forgot password?'}
                </button>
              )}

              <div id="auth-error" role="alert" aria-live="assertive" className={cn(error && 'mt-1')}>
                {error && <p className="text-meta text-fg flex items-start gap-2 rounded-lg bg-[color-mix(in_oklab,var(--color-off)_14%,transparent)] px-4 py-3"><AlertCircle className="text-off mt-0.5 size-4 shrink-0" aria-hidden />{error}</p>}
              </div>
              <div role="status" aria-live="polite" className={cn(info && 'mt-1')}>
                {info && <p className="text-meta text-fg flex items-start gap-2 rounded-lg bg-[color-mix(in_oklab,var(--color-ok)_14%,transparent)] px-4 py-3"><CheckCircle2 className="text-ok mt-0.5 size-4 shrink-0" aria-hidden />{info}</p>}
              </div>

              <Button type="submit" size="lg" full loading={busy === 'email'} disabled={!!busy}>
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </Button>
            </form>
          </Reveal>

          <Reveal className="mt-8 flex flex-col items-center gap-3 text-center">
            <p className="text-meta text-fg-2 flex max-w-[40ch] items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              Your practice data syncs securely to your account. You can keep using Sonaq without an account.
            </p>
            <Button variant="ghost" onClick={() => nav(onboarded ? '/' : '/onboarding')}>Continue without account</Button>
          </Reveal>
        </Stagger>
      </main>
    </div>
  )
}
