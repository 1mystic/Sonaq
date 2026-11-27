/* App shell + routes. Owned by lead. Screen files are owned by Wave 2 agents;
   each path below MUST default-export a React component. HashRouter = works in Capacitor (file://). */
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { HashRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Home as HomeIcon, Dumbbell, BookOpen, User, Route as RouteIcon, Piano, Play, Flame, Sun, Moon, Settings, Mic, Music2, LayoutGrid, Palette, Plug } from 'lucide-react'
import { BottomNav, PageTransition, RecordTipsProvider, Sheet, Sidebar, ToastProvider, Toaster } from '@/ui'
import { Logo } from '@/brand'
import { useUser, useProgress, useStreak, useSettings, applyTheme, applyAppearance } from '@/store'
import { initCloudSync, useCloudStore } from '@/store/cloud'
import { setMasterVolume, setRmsGate } from '@/audio'

const Home = lazy(() => import('@/screens/Home'))
const Landing = lazy(() => import('@/screens/landing/Landing'))
const Onboarding = lazy(() => import('@/screens/onboarding/Onboarding'))
const Session = lazy(() => import('@/screens/Session'))
const Profile = lazy(() => import('@/screens/Profile'))
const VoiceMap = lazy(() => import('@/screens/VoiceMap'))
const ExerciseScreen = lazy(() => import('@/screens/player/ExerciseScreen'))
const Practice = lazy(() => import('@/screens/explore/Practice'))
const Learn = lazy(() => import('@/screens/explore/Learn'))
const LearnModule = lazy(() => import('@/screens/explore/LearnModule'))
const LessonScreen = lazy(() => import('@/screens/explore/LessonScreen'))
const Tracks = lazy(() => import('@/screens/explore/Tracks'))
const TrackDetail = lazy(() => import('@/screens/explore/TrackDetail'))
const Languages = lazy(() => import('@/screens/explore/Languages'))
const LanguageDetail = lazy(() => import('@/screens/explore/LanguageDetail'))
const Studio = lazy(() => import('@/screens/Studio'))
const InstrumentsRouter = lazy(() => import('@/screens/instruments/InstrumentsRouter'))
const Showcase = lazy(() => import('@/ui/Showcase'))
const BrandKit = lazy(() => import('@/brand/BrandKit'))
const AuthScreen = lazy(() => import('@/screens/auth/AuthScreen'))
const SettingsScreen = lazy(() => import('@/screens/settings/Settings'))
const Archive = lazy(() => import('@/screens/archive/Archive'))
const ArchiveDetail = lazy(() => import('@/screens/archive/ArchiveDetail'))
const Songs = lazy(() => import('@/screens/songs/Songs'))
const SongDetail = lazy(() => import('@/screens/songs/SongDetail'))
const SongLearn = lazy(() => import('@/screens/songs/SongLearn'))
const Connectors = lazy(() => import('@/screens/connectors/Connectors'))
const YouTube = lazy(() => import('@/screens/connectors/YouTube'))
const YtSing = lazy(() => import('@/screens/connectors/Sing'))
const LyricsStudio = lazy(() => import('@/screens/songs/LyricsStudio'))

/** Primary destinations: the sidebar's first group and the phone bottom nav (plus a More sheet). */
const NAV = [
  { to: '/', icon: <HomeIcon size={22} strokeWidth={1.75} />, label: 'Home', end: true },
  { to: '/studio', icon: <Mic size={22} strokeWidth={1.75} />, label: 'Studio', match: ['/archive', '/voice-map'] },
  { to: '/songs', icon: <Music2 size={22} strokeWidth={1.75} />, label: 'Songs' },
  { to: '/practice', icon: <Dumbbell size={22} strokeWidth={1.75} />, label: 'Practice', match: ['/exercise', '/session'] },
]
const I = { size: 20, strokeWidth: 1.75 }
/** Explore group (sidebar) = the top of the phone More sheet. */
const EXPLORE = [
  { to: '/instruments', icon: <Piano {...I} />, label: 'Instruments and tools' },
  { to: '/tracks', icon: <RouteIcon {...I} />, label: 'Career tracks' },
  { to: '/learn', icon: <BookOpen {...I} />, label: 'Learn', match: ['/lesson', '/languages'] },
  { to: '/connectors', icon: <Plug {...I} />, label: 'Connectors' },
]
const MORE_ITEMS = [
  ...EXPLORE,
  { to: '/profile', icon: <User {...I} />, label: 'Profile' },
  { to: '/settings', icon: <Settings {...I} />, label: 'Settings' },
  { to: '/brand', icon: <Palette {...I} />, label: 'Brand kit' },
]
const MORE_PATHS = MORE_ITEMS.map((i) => i.to)

function Brand() {
  return (
    <Link to="/" className="flex h-11 items-center gap-3" aria-label="Sonaq home">
      <Logo size={36} />
    </Link>
  )
}

function SidebarFooter() {
  const streak = useStreak()
  const s = useProgress((x) => x.todaySession)
  const done = s ? s.completed.length : 0
  const total = s ? s.blocks.length : 0
  return (
    <Link to="/session" className="surface-1 group block rounded-lg p-4 transition duration-200 hover:border-line-strong hover:bg-ink-800">
      <p className="text-micro text-fg-3 uppercase">Today</p>
      <p className="text-body mt-1 font-semibold">{total ? `${done} of ${total} done` : 'Build your plan'}</p>
      <div className="text-meta text-fg-2 mt-3 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5"><Flame size={14} /> <span className="font-mono">{streak}</span> day streak</span>
        <span className="bg-accent inline-flex size-8 items-center justify-center rounded-full transition group-hover:scale-105"><Play size={14} className="fill-current" /></span>
      </div>
    </Link>
  )
}

/** Light/dark toggle. Flips the *resolved* theme (system → explicit). */
function useThemeToggle() {
  const theme = useSettings((x) => x.theme)
  const set = useSettings((x) => x.set)
  const prefersLight = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches
  const isLight = theme === 'light' || (theme === 'system' && prefersLight)
  return { isLight, toggle: () => set({ theme: isLight ? 'dark' : 'light' }) }
}

function ThemeIconButton({ className }: { className?: string }) {
  const { isLight, toggle } = useThemeToggle()
  const label = isLight ? 'Switch to dark theme' : 'Switch to light theme'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={'interactive text-fg-2 hover:text-fg inline-flex items-center justify-center rounded-full [&>svg]:stroke-[1.75] ' + (className ?? 'size-14 [&>svg]:size-[22px]')}
    >
      {isLight ? <Moon /> : <Sun />}
    </button>
  )
}

function SidebarSettings() {
  const { isLight } = useThemeToggle()
  return (
    <div className="mt-3 flex flex-col gap-1">
      <NavLink
        to="/profile"
        className={({ isActive }) => 'interactive text-body flex h-11 items-center gap-3 rounded-md px-3 font-medium ' + (isActive ? 'text-fg' : 'text-fg-2 hover:text-fg')}
      >
        <User size={20} strokeWidth={1.75} />
        <span className="truncate">Profile</span>
      </NavLink>
      <div className="flex items-center gap-2">
      <Link
        to="/settings"
        className="interactive text-fg-2 hover:text-fg text-body flex h-11 flex-1 items-center gap-3 rounded-md px-3 font-medium"
      >
        <Settings size={20} strokeWidth={1.75} />
        <span className="truncate">Settings</span>
        <span className="text-meta text-fg-3 ml-auto">{isLight ? 'Light' : 'Dark'}</span>
      </Link>
      <ThemeIconButton className="surface-2 size-11 rounded-md [&>svg]:size-5" />
      </div>
    </div>
  )
}

/** Phone-only "More" button: opens a sheet with everything that is not in the bottom bar. */
function MoreButton() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const { isLight, toggle } = useThemeToggle()
  const active = MORE_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
  useEffect(() => setOpen(false), [pathname])
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="More"
        aria-haspopup="dialog"
        className={'interactive inline-flex size-14 items-center justify-center rounded-full [&>svg]:size-[22px] [&>svg]:stroke-[1.75] ' + (active ? 'text-on-accent' : 'text-fg-2 hover:text-fg')}
      >
        {active && <span className="bg-accent absolute inset-0 -z-[1] rounded-full shadow-glow" aria-hidden />}
        <LayoutGrid />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="More">
        <ul className="grid grid-cols-3 gap-2">
          {MORE_ITEMS.map((it) => (
            <li key={it.to}>
              <Link to={it.to} className="surface-2 text-meta hover:bg-ink-700 flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-lg p-2 text-center font-semibold [&>svg]:text-fg-2">
                {it.icon}
                <span className="leading-tight">{it.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <button type="button" onClick={toggle} className="surface-2 text-body mt-3 flex h-12 w-full items-center justify-between rounded-lg px-4 font-medium">
          <span className="inline-flex items-center gap-3">{isLight ? <Moon size={20} strokeWidth={1.75} /> : <Sun size={20} strokeWidth={1.75} />}Theme</span>
          <span className="text-meta text-fg-2">{isLight ? 'Light, switch to dark' : 'Dark, switch to light'}</span>
        </button>
      </Sheet>
    </>
  )
}

/** Full-screen flows hide the bottom nav. */
const NO_NAV = [/^\/welcome/, /^\/auth/, /^\/onboarding/, /^\/session/, /^\/exercise\//, /^\/lesson\//, /^\/dev/]

/** Where a visitor with no finished onboarding belongs: signed-in users finish onboarding, new visitors see the landing page. */
function EntryRedirect() {
  const user = useCloudStore((s) => s.user)
  const status = useCloudStore((s) => s.status)
  // A signed-in user's profile may still be arriving from the cloud: wait before deciding.
  const [waited, setWaited] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => setWaited(true), 4000); return () => window.clearTimeout(t) }, [])
  if (user && status === 'syncing' && !waited) return <div className="bg-app min-h-dvh" />
  return <Navigate to={user ? '/onboarding' : '/welcome'} replace />
}

function RequireOnboarded({ children }: { children: ReactNode }) {
  const onboarded = useUser((s) => s.profile.onboarded)
  return onboarded ? <>{children}</> : <EntryRedirect />
}

function FallbackRoute() {
  const onboarded = useUser((s) => s.profile.onboarded)
  return onboarded ? <Navigate to="/" replace /> : <EntryRedirect />
}

function Shell() {
  const { pathname } = useLocation()
  const ensureToday = useProgress((s) => s.ensureToday)
  const onboarded = useUser((s) => s.profile.onboarded)
  useEffect(() => { if (onboarded) void ensureToday() }, [onboarded, ensureToday])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const theme = useSettings((x) => x.theme)
  // Appearance (theme, motion, text size, contrast, density) + audio prefs, re-applied on any settings change
  useEffect(() => {
    applyAppearance()
    const st = useSettings.getState()
    setMasterVolume(st.masterVolume)
    setRmsGate(st.rmsGate)
    initCloudSync()
    return useSettings.subscribe(() => applyAppearance())
  }, [])
  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const on = () => applyTheme('system')
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [theme])
  const showNav = !NO_NAV.some((r) => r.test(pathname))

  return (
    <>
      {showNav && <Sidebar primary={NAV} secondary={EXPLORE} brand={<Brand />} footer={<>{onboarded && <SidebarFooter />}<SidebarSettings /></>} />}
      <div className={showNav ? 'lg:pl-[248px]' : undefined}>
      <Suspense fallback={<div className="bg-app min-h-dvh" />}>
        <PageTransition key={pathname}>
        <Routes>
          <Route path="/welcome" element={<Landing />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/" element={<RequireOnboarded><Home /></RequireOnboarded>} />
          <Route path="/session" element={<RequireOnboarded><Session /></RequireOnboarded>} />
          <Route path="/exercise/:id" element={<ExerciseScreen />} />
          <Route path="/practice" element={<Practice />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/learn/:moduleId" element={<LearnModule />} />
          <Route path="/lesson/:id" element={<LessonScreen />} />
          <Route path="/tracks" element={<Tracks />} />
          <Route path="/tracks/:id" element={<TrackDetail />} />
          <Route path="/languages" element={<Languages />} />
          <Route path="/languages/:code" element={<LanguageDetail />} />
          <Route path="/studio" element={<Studio />} />
          {/* Tools merged into Instruments; Recorder merged into the Voice Archive. Old paths redirect. */}
          <Route path="/tools" element={<Navigate to="/instruments" replace />} />
          <Route path="/tools/tuner" element={<Navigate to="/instruments/tuner" replace />} />
          <Route path="/tools/metronome" element={<Navigate to="/instruments/metronome" replace />} />
          <Route path="/tools/range" element={<Navigate to="/instruments/range" replace />} />
          <Route path="/tools/recorder" element={<Navigate to="/archive" replace />} />
          <Route path="/profile" element={<RequireOnboarded><Profile /></RequireOnboarded>} />
          <Route path="/voice-map" element={<RequireOnboarded><VoiceMap /></RequireOnboarded>} />
          <Route path="/instruments/*" element={<InstrumentsRouter />} />
          <Route path="/dev/ui" element={<Showcase />} />
          <Route path="/brand" element={<BrandKit />} />
          <Route path="/auth" element={<AuthScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/archive" element={<Archive />} />
          <Route path="/archive/:id" element={<ArchiveDetail />} />
          <Route path="/songs" element={<Songs />} />
          <Route path="/songs/:id" element={<SongDetail />} />
          <Route path="/songs/:id/learn" element={<SongLearn />} />
          <Route path="/songs/:id/lyrics" element={<LyricsStudio />} />
          <Route path="/connectors" element={<Connectors />} />
          <Route path="/connectors/youtube" element={<YouTube />} />
          <Route path="/connectors/youtube/sing/:videoId" element={<YtSing />} />
          <Route path="*" element={<FallbackRoute />} />
        </Routes>
        </PageTransition>
      </Suspense>
      </div>
      {showNav && <BottomNav items={NAV} trailing={<MoreButton />} className="px-3" />}
      <Toaster />
    </>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <RecordTipsProvider>
        <HashRouter>
          <Shell />
        </HashRouter>
      </RecordTipsProvider>
    </ToastProvider>
  )
}
