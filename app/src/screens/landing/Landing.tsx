/* Public landing page, served to first-time visitors at /welcome. No account needed to use the app. */
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import {
  Activity, Archive, ArrowRight, CalendarCheck, Check, ChevronDown, CloudOff, Download, Ear, Globe2, Lock, Menu, Mic,
  Moon, Music2, Piano, Route as RouteIcon, ShieldCheck, Smartphone, Sun, Code2, Palette, type LucideIcon,
} from 'lucide-react'
import { Logo } from '@/brand'
import { Card, ConsolePanel, StepArt, LedReadout, Led, Reveal, ResponsiveGrid, Sheet, Stagger, cn } from '@/ui'
import { useSettings } from '@/store'
import { allExercises, allLessons, careerTracks, languagePacks } from '@/content'
import { PitchDemo } from './PitchDemo'

const APK = 'https://github.com/1mystic/Sonaq/releases/latest'
const GITHUB = 'https://github.com/1mystic/Sonaq'
const LINKS = [
  { id: 'features', label: 'Features' },
  { id: 'how', label: 'How it works' },
  { id: 'instruments', label: 'Instruments' },
  { id: 'faq', label: 'FAQ' },
]

const btn = {
  accent: 'interactive-accent bg-accent text-on-accent shadow-glow',
  surface: 'interactive surface-2 text-fg',
  ghost: 'interactive bg-transparent text-fg',
}
const btnSize = { sm: 'h-10 px-4 text-meta', md: 'h-12 px-5 text-body', lg: 'h-14 px-7 text-body' }
function LinkBtn({ to, variant = 'accent', size = 'md', className, children }: { to: string; variant?: keyof typeof btn; size?: keyof typeof btnSize; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={cn('relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap', btn[variant], btnSize[size], className)}>
      {children}
    </Link>
  )
}

function scrollToId(id: string, smooth: boolean) {
  const el = document.getElementById(id)
  if (!el) return
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 88, behavior: smooth ? 'smooth' : 'auto' })
}

function useTheme() {
  const theme = useSettings((x) => x.theme)
  const set = useSettings((x) => x.set)
  const prefersLight = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: light)').matches
  const isLight = theme === 'light' || (theme === 'system' && prefersLight)
  return { isLight, toggle: () => set({ theme: isLight ? 'dark' : 'light' }) }
}

const wrap = 'mx-auto w-full max-w-[1200px] px-5 md:px-8'

function SectionHead({ eyebrow, title, sub, center = true }: { eyebrow: string; title: ReactNode; sub?: string; center?: boolean }) {
  return (
    <div className={cn('mb-10 lg:mb-14', center && 'mx-auto max-w-[680px] text-center')}>
      <p className="text-micro text-fg-3 uppercase tracking-[0.14em]">{eyebrow}</p>
      <h2 className="mt-3 text-[1.875rem] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[2.375rem] lg:text-[2.75rem]">{title}</h2>
      {sub && <p className="text-body text-fg-2 mt-4 sm:text-[1.0625rem]">{sub}</p>}
    </div>
  )
}

function IconTile({ icon: Icon, size = 44 }: { icon: LucideIcon; size?: number }) {
  return (
    <span
      className="bg-accent-soft grid shrink-0 place-items-center rounded-xl border border-[color-mix(in_oklab,var(--color-violet)_38%,transparent)] text-[var(--color-violet)] shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Icon size={size * 0.5} strokeWidth={1.75} />
    </span>
  )
}

/* ---------------- Top bar ---------------- */
function TopBar() {
  const reduce = !!useReducedMotion()
  const { isLight, toggle } = useTheme()
  const [open, setOpen] = useState(false)
  const jump = (id: string) => { setOpen(false); window.setTimeout(() => scrollToId(id, !reduce), open ? 260 : 0) }
  const themeLabel = isLight ? 'Switch to dark theme' : 'Switch to light theme'
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 md:px-6">
      <div className="nav-glass mx-auto flex h-14 w-full max-w-[1200px] items-center gap-2 rounded-full pr-2 pl-4 md:h-16 md:pl-5">
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })} aria-label="Sonaq, back to top" className="flex h-11 items-center">
          <Logo size={32} />
        </button>
        <nav aria-label="Sections" className="ml-6 hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <button key={l.id} type="button" onClick={() => jump(l.id)} className="interactive text-body text-fg-2 hover:text-fg h-10 rounded-full px-4 font-medium">
              {l.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" onClick={toggle} aria-label={themeLabel} title={themeLabel} className="interactive text-fg-2 hover:text-fg max-md:hidden inline-flex size-11 items-center justify-center rounded-full [&>svg]:size-5 [&>svg]:stroke-[1.75]">
            {isLight ? <Moon /> : <Sun />}
          </button>
          <LinkBtn to="/auth?next=/" variant="ghost" size="sm" className="max-md:hidden">Sign in</LinkBtn>
          <LinkBtn to="/onboarding" size="sm">Get started</LinkBtn>
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-haspopup="dialog" className="interactive text-fg-2 hover:text-fg inline-flex size-11 items-center justify-center rounded-full lg:hidden [&>svg]:size-5 [&>svg]:stroke-[1.75]">
            <Menu />
          </button>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Menu">
        <ul className="flex flex-col gap-2">
          {LINKS.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={() => jump(l.id)} className="surface-2 interactive text-body flex h-12 w-full items-center justify-between rounded-lg px-4 font-medium">
                {l.label}<ArrowRight size={16} className="text-fg-3" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={toggle} className="surface-2 interactive text-body mt-2 flex h-12 w-full items-center justify-between rounded-lg px-4 font-medium">
          <span className="inline-flex items-center gap-3">{isLight ? <Moon size={18} strokeWidth={1.75} /> : <Sun size={18} strokeWidth={1.75} />}Theme</span>
          <span className="text-meta text-fg-2">{isLight ? 'Light, switch to dark' : 'Dark, switch to light'}</span>
        </button>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <LinkBtn to="/auth?next=/" variant="surface">Sign in</LinkBtn>
          <LinkBtn to="/auth?mode=signup&next=/onboarding">Create account</LinkBtn>
        </div>
      </Sheet>
    </header>
  )
}

/* ---------------- Hero ---------------- */
function WaveBackdrop() {
  const pts = Array.from({ length: 121 }, (_, i) => {
    const x = i * 20
    const y = 90 + Math.sin(i / 5.2) * 26 * Math.sin(i / 23 + 1) + Math.sin(i / 1.9) * 5
    return `${i ? 'L' : 'M'}${x} ${y.toFixed(1)}`
  }).join('')
  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 -z-10 h-[220px] overflow-hidden opacity-60 [mask-image:linear-gradient(90deg,transparent,#000_20%,#000_80%,transparent)]" aria-hidden>
      <style>{`@keyframes sq-wave{from{transform:translateX(0)}to{transform:translateX(-50%)}}@keyframes sq-needle{0%{transform:rotate(-24deg)}18%{transform:rotate(9deg)}30%{transform:rotate(-5deg)}40%{transform:rotate(3deg)}50%,62%{transform:rotate(0deg)}72%{transform:rotate(14deg)}84%{transform:rotate(-8deg)}100%{transform:rotate(-24deg)}}.sq-needle{animation:sq-needle 8s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.sq-wave,.sq-needle{animation:none!important}}`}</style>
      <svg className="sq-wave h-full w-[200%] max-w-none" style={{ animation: 'sq-wave 38s linear infinite' }} viewBox="0 0 2400 180" preserveAspectRatio="none">
        <defs>
          <linearGradient id="sqw" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-violet)" stopOpacity="0" />
            <stop offset=".5" stopColor="var(--color-violet)" stopOpacity=".55" />
            <stop offset="1" stopColor="var(--color-violet)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={pts} fill="none" stroke="url(#sqw)" strokeWidth="1.5" />
      </svg>
    </div>
  )
}

function Hero() {
  return (
    <section className="relative isolate">
      <div className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[780px] bg-[radial-gradient(55%_55%_at_72%_32%,color-mix(in_oklab,var(--color-violet)_24%,transparent),transparent_72%),radial-gradient(40%_40%_at_10%_10%,color-mix(in_oklab,var(--color-violet)_10%,transparent),transparent_70%)]" aria-hidden />
      <WaveBackdrop />
      <div className={cn(wrap, 'grid items-center gap-14 pt-12 pb-16 lg:grid-cols-[1.02fr_1fr] lg:gap-12 lg:pt-24 lg:pb-24')}>
        <Stagger className="flex flex-col items-start" itemClassName="w-full" step={0.07}>
          <span className="glass text-meta text-fg-2 inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 font-medium">
            <span className="size-1.5 rounded-full bg-[var(--color-violet)]" aria-hidden />
            Adaptive vocal coach
          </span>
          <h1 className="mt-6 text-[clamp(2.5rem,10.5vw,3.75rem)] leading-[1.04] font-bold tracking-[-0.04em] text-balance lg:text-[4.5rem]">
            Train the <span className="text-accent pr-[0.08em] italic">voice</span> that moves you.
          </h1>
          <p className="text-fg-2 mt-6 max-w-[54ch] text-[1.0625rem] leading-relaxed sm:text-[1.1875rem]">
            A daily coach that adapts to your range and goals, shows your pitch live as you sing, and guides you through singing, speaking and career tracks, one short session at a time.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <LinkBtn to="/onboarding" size="lg" className="w-full sm:w-auto">Get started free <ArrowRight size={18} strokeWidth={1.75} /></LinkBtn>
            <LinkBtn to="/onboarding?quick=1" variant="surface" size="lg" className="w-full sm:w-auto"><Mic size={18} strokeWidth={1.75} /> Try it now</LinkBtn>
          </div>
          <p className="text-meta text-fg-3 mt-5">No account needed · Free · Works offline</p>
        </Stagger>

        <Reveal delay={0.15} className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
          <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[40px] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-violet)_26%,transparent),transparent)]" aria-hidden />
          <div className="glass rounded-[28px] p-3 shadow-e3 sm:p-4">
            <div className="flex items-center justify-between px-2 pb-3">
              <span className="text-meta inline-flex items-center gap-2 font-semibold"><Activity size={15} strokeWidth={1.75} className="text-[var(--color-violet)]" aria-hidden />Live pitch</span>
              <span className="text-micro text-fg-3 font-mono">G3 to D4</span>
            </div>
            <PitchDemo height={260} />
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------------- Facts strip ---------------- */
function Facts() {
  const items = [
    [allExercises.length, 'exercises'],
    [allLessons.length, 'illustrated lessons'],
    [careerTracks.length, 'career tracks'],
    [languagePacks.length, 'languages'],
    ['7+', 'instrument tools'],
    ['0', 'recordings uploaded'],
  ] as const
  return (
    <section aria-label="What is inside" className={wrap}>
      <Reveal>
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-[var(--color-line)] shadow-e1 sm:grid-cols-3 lg:grid-cols-6">
          {items.map(([n, l]) => (
            <li key={l} className="flex flex-col items-center justify-center bg-[var(--color-ink-850)] px-3 py-6 text-center">
              <span className="font-mono text-[1.75rem] leading-none font-bold tabular-nums sm:text-[2rem]">{n}</span>
              <span className="text-meta text-fg-2 mt-2">{l}</span>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  )
}

/* ---------------- Features ---------------- */
const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: CalendarCheck, title: 'Adaptive daily plan', body: 'A short session built from your range, goals and how each exercise went.' },
  { icon: Activity, title: 'Live pitch feedback', body: 'Watch your voice traced against the target note as you sing.' },
  { icon: Ear, title: 'Ear and rhythm training', body: 'Gentle, no-shame practice for hearing pitch and keeping a beat. Tone-deaf friendly.' },
  { icon: RouteIcon, title: 'Career tracks', body: 'Singer, choir, voice actor, dubbing, executive presence and more, each with milestones.' },
  { icon: Globe2, title: 'World Voice languages', body: 'Tones, vowels and rhythm practice for sounds beyond English.' },
  { icon: Archive, title: 'Voice Archive', body: 'Record yourself, listen back and get feedback you can compare over time.' },
  { icon: Music2, title: 'Song Studio', body: 'Learn your own songs with guided, section by section practice.' },
  { icon: Piano, title: 'Instrument mode', body: 'Tuner, chords, piano, tanpura drone and a Keys course, all in one place.' },
  { icon: ShieldCheck, title: 'Private by design', body: 'Audio is analysed on your device. Your recordings are not uploaded.' },
]
function Features() {
  return (
    <section id="features" className={cn(wrap, 'py-16 lg:py-24')}>
      <SectionHead eyebrow="Features" title="Everything a vocal coach does, in your pocket." sub="Built around short, focused practice and clear visual feedback, so you always know what to do next." />
      <ResponsiveGrid base={1} md={2} lg={3} gap={4}>
        {FEATURES.map((f, i) => (
          <Reveal key={f.title} delay={(i % 3) * 0.06} className="flex">
            <Card interactive padded={false} className="w-full p-6">
              <IconTile icon={f.icon} />
              <h3 className="text-section mt-5 font-semibold">{f.title}</h3>
              <p className="text-body text-fg-2 mt-2">{f.body}</p>
            </Card>
          </Reveal>
        ))}
      </ResponsiveGrid>
    </section>
  )
}

/* ---------------- How it works ---------------- */
function Steps() {
  const steps: { title: string; body: string; visual: ReactNode }[] = [
    { title: 'Find your range', body: 'A quick, friendly check finds the notes you can sing comfortably today.', visual: <StepArt kind="range" className="mt-auto" /> },
    { title: 'Get your daily plan', body: 'Warm-up, technique, ear training and a track exercise, sized to your minutes.', visual: <StepArt kind="plan" className="mt-auto" /> },
    { title: 'Practise with live feedback', body: 'Sing along and see how close you are, note by note, as it happens.', visual: <StepArt kind="feedback" className="mt-auto" /> },
    { title: 'Track your progress', body: 'Skills level up as you improve, and streaks keep the habit going.', visual: <StepArt kind="progress" className="mt-auto" /> },
  ]
  return (
    <section id="how" className={cn(wrap, 'py-16 lg:py-24')}>
      <SectionHead eyebrow="How it works" title="From first note to steady progress." sub="Four simple steps, and the app handles the planning." />
      <ol className="relative grid gap-4 lg:grid-cols-4 lg:gap-5">
        <div className="pointer-events-none absolute top-[27px] right-[12%] left-[12%] hidden h-px bg-gradient-to-r from-transparent via-[var(--color-line-strong)] to-transparent lg:block" aria-hidden />
        {steps.map((s, i) => (
          <li key={s.title} className="flex list-none">
            <Reveal delay={i * 0.07} className="flex w-full">
              <Card padded={false} className="flex w-full flex-col p-5">
                <span className="bg-accent grid size-[54px] shrink-0 place-items-center rounded-full font-mono text-section font-bold shadow-glow" aria-hidden>{i + 1}</span>
                <h3 className="text-section mt-5 font-semibold lg:min-h-[3rem]">{s.title}</h3>
                <p className="text-body text-fg-2 mt-2 mb-5">{s.body}</p>
                {s.visual}
              </Card>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ---------------- Showcase ---------------- */
function TunerPanel() {
  const reduce = useReducedMotion()
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    if (reduce) return
    const id = window.setInterval(() => setBeat((b) => (b + 1) % 4), 667)
    return () => window.clearInterval(id)
  }, [reduce])
  return (
    <ConsolePanel className="flex h-full flex-col p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <p className="text-micro uppercase tracking-[0.14em] text-white/60">Tuner</p>
        <LedReadout value="A4" unit="440 Hz" />
      </div>
      <div className="relative mx-auto mt-6 w-full max-w-[320px]">
        <svg viewBox="0 0 240 132" className="w-full" aria-hidden>
          <path d="M20 120A100 100 0 0 1 220 120" fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="2" />
          {Array.from({ length: 21 }, (_, i) => {
            const a = Math.PI * (1 - i / 20)
            const long = i % 5 === 0
            const r1 = long ? 84 : 90
            return <line key={i} x1={120 + Math.cos(a) * r1} y1={120 - Math.sin(a) * r1} x2={120 + Math.cos(a) * 100} y2={120 - Math.sin(a) * 100} stroke={i === 10 ? 'var(--color-led-green)' : 'rgb(255 255 255 / 0.4)'} strokeWidth={long ? 2 : 1} />
          })}
          {/* Needle pivots on the hub (120,120) in viewBox units; CSS keyframes avoid motion's fill-box origin on SVG */}
          <g className={reduce ? undefined : 'sq-needle'} style={{ transformBox: 'view-box', transformOrigin: '120px 120px' }}>
            <line x1="120" y1="120" x2="120" y2="30" stroke="var(--color-led-amber)" strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <circle cx="120" cy="120" r="7" fill="var(--color-led-amber)" />
        </svg>
      </div>
      <div className="mt-6 flex items-center justify-between rounded-lg bg-black/40 px-4 py-3 shadow-console-inset">
        <p className="text-micro uppercase tracking-[0.14em] text-white/60">Metronome 90</p>
        <div className="flex items-center gap-3" aria-hidden>
          {[0, 1, 2, 3].map((i) => <Led key={i} on={beat === i} color={i === 0 ? 'amber' : 'green'} />)}
        </div>
      </div>
      <ul className="mt-6 flex flex-wrap gap-2">
        {['Tuner', 'Metronome', 'Chords', 'Piano', 'Tanpura drone', 'Pitch pipe', 'Transpose', 'Range finder'].map((t) => (
          <li key={t} className="text-meta rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-white/80">{t}</li>
        ))}
      </ul>
    </ConsolePanel>
  )
}
function Showcase() {
  return (
    <section id="instruments" className={cn(wrap, 'py-16 lg:py-24')}>
      <SectionHead eyebrow="Pro tools built in" title="Practice tools that feel like real gear." sub="A studio-grade tuner, metronome, chord and piano tools, and a tanpura drone sit one tap away from your lessons." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Reveal className="flex"><div className="w-full"><TunerPanel /></div></Reveal>
        <Reveal delay={0.08} className="flex">
          <Card variant="hero" padded={false} className="flex w-full flex-col p-6 lg:p-8">
            <IconTile icon={RouteIcon} />
            <h3 className="mt-5 text-[1.5rem] leading-tight font-bold tracking-[-0.02em]">Career tracks for the voice you need</h3>
            <p className="text-body text-fg-2 mt-3">Pick a track and the daily plan leans toward its skills, with milestones along the way. Change tracks any time.</p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {careerTracks.map((t) => (
                <li key={t.id} className="surface-2 text-meta text-fg-2 rounded-full px-3.5 py-1.5 font-medium">{t.title}</li>
              ))}
            </ul>
            <div className="mt-auto pt-8">
              <LinkBtn to="/onboarding" variant="surface">Choose your track <ArrowRight size={16} strokeWidth={1.75} /></LinkBtn>
            </div>
          </Card>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------------- Privacy ---------------- */
function Privacy() {
  const pts: { icon: LucideIcon; title: string; body: string }[] = [
    { icon: Lock, title: 'Recordings stay on your device', body: 'Pitch is analysed locally. Your voice recordings are saved on your device and are not uploaded.' },
    { icon: CloudOff, title: 'An account is optional', body: 'Create one only if you want your progress to sync across devices. Everything works without it.' },
    { icon: Smartphone, title: 'Install it like an app', body: 'Add Sonaq to your home screen from your browser, and keep practising offline.' },
  ]
  return (
    <section id="privacy" className={cn(wrap, 'py-16 lg:py-24')}>
      <div className="grid items-start gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <SectionHead center={false} eyebrow="Privacy and offline" title="Your voice is yours." sub="Sonaq is designed to work without sending your audio anywhere." />
          <Stagger className="flex flex-col gap-6">
            {pts.map((p) => (
              <div key={p.title} className="flex gap-4">
                <IconTile icon={p.icon} size={44} />
                <div>
                  <h3 className="text-section font-semibold">{p.title}</h3>
                  <p className="text-body text-fg-2 mt-1">{p.body}</p>
                </div>
              </div>
            ))}
          </Stagger>
        </div>
        <Reveal delay={0.08}>
          <Card variant="glow" padded={false} className="p-6 lg:p-8">
            <p className="text-micro text-fg-3 uppercase tracking-[0.14em]">Get the app</p>
            <h3 className="mt-3 text-[1.5rem] leading-tight font-bold tracking-[-0.02em]">Android app and web app</h3>
            <p className="text-body text-fg-2 mt-3">Download the APK for Android, or open Sonaq in any modern browser and install it as a PWA.</p>
            <ul className="text-body text-fg-2 mt-5 flex flex-col gap-2.5">
              {['Free, with no ads', 'Works offline after the first load', 'Headphones recommended for ear training'].map((t) => (
                <li key={t} className="flex items-center gap-2.5"><Check size={16} strokeWidth={2} className="shrink-0 text-ok" aria-hidden />{t}</li>
              ))}
            </ul>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a href={APK} target="_blank" rel="noreferrer" className={cn('relative inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold', btn.accent)}>
                <Download size={18} strokeWidth={1.75} /> Download Android APK
              </a>
              <LinkBtn to="/onboarding" variant="surface">Use on the web</LinkBtn>
            </div>
          </Card>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------------- FAQ ---------------- */
const FAQ: { q: string; a: string }[] = [
  { q: 'Am I tone deaf?', a: 'Very likely not. True tone deafness (congenital amusia) affects about 1.5% of people. Most people who struggle to match pitch can improve with training, especially with visual feedback. Sonaq includes a gentle screening and a no-shame starter track, but it is not a diagnosis.' },
  { q: 'Do I need an account?', a: 'No. You can use everything without signing up. An account is optional and only adds backup and sync across your devices.' },
  { q: 'Is it free?', a: 'Yes. Sonaq is free to use on the web and on Android.' },
  { q: 'Does it work offline?', a: 'Yes. After the first load, the app and your practice work without a connection. Sync with an account resumes when you are back online.' },
  { q: 'Is my voice data uploaded?', a: 'No. Pitch analysis happens on your device and your recordings are stored locally. If you create an account, only your progress and settings sync, not your audio.' },
  { q: 'What do I need?', a: 'A phone, tablet or computer with a microphone. Headphones are recommended so the reference notes do not leak into your mic, especially for ear training. A quiet room helps.' },
  { q: 'Is this medical advice?', a: 'No. Sonaq is a practice tool, not a medical product. If you have persistent hoarseness or pain when you use your voice, please see a doctor or a speech-language pathologist.' },
]
function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className={cn(wrap, 'py-16 lg:py-24')}>
      <SectionHead eyebrow="FAQ" title="Honest answers." />
      <Reveal className="mx-auto max-w-[780px]">
        <div className="surface-1 divide-y divide-[var(--color-line)] overflow-hidden rounded-2xl">
          {FAQ.map((f, i) => {
            const on = open === i
            return (
              <div key={f.q}>
                <h3>
                  <button type="button" aria-expanded={on} aria-controls={`faq-${i}`} id={`faq-b-${i}`} onClick={() => setOpen(on ? null : i)} className="interactive text-body flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold">
                    {f.q}
                    <ChevronDown size={18} strokeWidth={1.75} className={cn('text-fg-3 shrink-0 transition-transform duration-300', on && 'rotate-180')} aria-hidden />
                  </button>
                </h3>
                <div id={`faq-${i}`} role="region" aria-labelledby={`faq-b-${i}`} className={cn('grid transition-[grid-template-rows] duration-300 ease-out', on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                  <div className="overflow-hidden">
                    <p className="text-body text-fg-2 px-5 pb-5">{f.a}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </Reveal>
    </section>
  )
}

/* ---------------- Final CTA + footer ---------------- */
function FinalCta() {
  return (
    <section className={cn(wrap, 'py-16 lg:py-24')}>
      <Reveal>
        <Card variant="glow" padded={false} className="relative overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12 lg:py-20">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(50%_80%_at_50%_0%,color-mix(in_oklab,var(--color-violet)_26%,transparent),transparent)]" aria-hidden />
          <h2 className="mx-auto max-w-[18ch] text-[2rem] leading-[1.08] font-bold tracking-[-0.035em] text-balance sm:text-[2.75rem] lg:text-[3.25rem]">Your first note is a few taps away.</h2>
          <p className="text-fg-2 mx-auto mt-4 max-w-[48ch] text-[1.0625rem]">Start free, with no sign-up. Add an account later if you want sync.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <LinkBtn to="/onboarding" size="lg" className="w-full sm:w-auto">Get started free <ArrowRight size={18} strokeWidth={1.75} /></LinkBtn>
            <LinkBtn to="/auth?mode=signup&next=/onboarding" variant="surface" size="lg" className="w-full sm:w-auto">Create account</LinkBtn>
          </div>
        </Card>
      </Reveal>
    </section>
  )
}

function Footer() {
  const reduce = !!useReducedMotion()
  const nav = useNavigate()
  const link = 'interactive text-meta text-fg-2 hover:text-fg inline-flex h-10 items-center gap-2 rounded-full px-3 font-medium'
  return (
    <footer className="border-t border-line">
      <div className={cn(wrap, 'flex flex-col items-center justify-between gap-6 py-10 md:flex-row')}>
        <div className="flex flex-col items-center gap-2 md:items-start">
          <Logo size={30} />
          <p className="text-meta text-fg-3">© 2026 Sonaq. Train the voice that moves you.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-1">
          <a href={GITHUB} target="_blank" rel="noreferrer" className={link}><Code2 size={16} strokeWidth={1.75} />GitHub</a>
          <button type="button" onClick={() => nav('/brand')} className={link}><Palette size={16} strokeWidth={1.75} />Brand kit</button>
          <button type="button" onClick={() => scrollToId('privacy', !reduce)} className={link}><Lock size={16} strokeWidth={1.75} />Privacy</button>
          <Link to="/auth?next=/" className={link}>Sign in</Link>
        </nav>
      </div>
    </footer>
  )
}

export default function Landing() {
  return (
    <div className="bg-app min-h-dvh overflow-x-clip">
      <a href="#features" onClick={(e) => { e.preventDefault(); scrollToId('features', false) }} className="focus:bg-accent sr-only rounded-full px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">Skip to content</a>
      <TopBar />
      <main>
        <Hero />
        <Facts />
        <Features />
        <Steps />
        <Showcase />
        <Privacy />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
