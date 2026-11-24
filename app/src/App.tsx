/* App shell + routes. Owned by lead. Screen files are owned by Wave 2 agents;
   each path below MUST default-export a React component. HashRouter = works in Capacitor (file://). */
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Home as HomeIcon, Dumbbell, BookOpen, User, Route as RouteIcon, Globe2, SlidersHorizontal, Piano, Play, Flame, Sun, Moon, Settings } from 'lucide-react'
import { BottomNav, PageTransition, Sidebar, ToastProvider, Toaster } from '@/ui'
import { Logo } from '@/brand'
import { useUser, useProgress, useStreak, useSettings, applyTheme, applyAppearance } from '@/store'
import { initCloudSync } from '@/store/cloud'
import { setMasterVolume, setRmsGate } from '@/audio'

const Home = lazy(() => import('@/screens/Home'))
const Onboarding = lazy(() => import('@/screens/onboarding/Onboarding'))
const Session = lazy(() => import('@/screens/Session'))
const Profile = lazy(() => import('@/screens/Profile'))
const ExerciseScreen = lazy(() => import('@/screens/player/ExerciseScreen'))
const Practice = lazy(() => import('@/screens/explore/Practice'))
const Learn = lazy(() => import('@/screens/explore/Learn'))
const LearnModule = lazy(() => import('@/screens/explore/LearnModule'))
const LessonScreen = lazy(() => import('@/screens/explore/LessonScreen'))
const Tracks = lazy(() => import('@/screens/explore/Tracks'))
const TrackDetail = lazy(() => import('@/screens/explore/TrackDetail'))
const Languages = lazy(() => import('@/screens/explore/Languages'))
const LanguageDetail = lazy(() => import('@/screens/explore/LanguageDetail'))
const Tools = lazy(() => import('@/screens/tools/Tools'))
const Tuner = lazy(() => import('@/screens/tools/Tuner'))
const MetronomeTool = lazy(() => import('@/screens/tools/MetronomeTool'))
const RangeTool = lazy(() => import('@/screens/tools/RangeTool'))
const RecorderTool = lazy(() => import('@/screens/tools/RecorderTool'))
const InstrumentsRouter = lazy(() => import('@/screens/instruments/InstrumentsRouter'))
const Showcase = lazy(() => import('@/ui/Showcase'))
const BrandKit = lazy(() => import('@/brand/BrandKit'))
const AuthScreen = lazy(() => import('@/screens/auth/AuthScreen'))
const SettingsScreen = lazy(() => import('@/screens/settings/Settings'))
const Archive = lazy(() => import('@/screens/archive/Archive'))
const ArchiveDetail = lazy(() => import('@/screens/archive/ArchiveDetail'))
const Songs = lazy(() => import('@/screens/songs/Songs'))
const SongDetail = lazy(() => import('@/screens/songs/SongDetail'))

const NAV = [
  { to: '/', icon: <HomeIcon size={22} strokeWidth={1.75} />, label: 'Home', end: true },
  { to: '/practice', icon: <Dumbbell size={22} strokeWidth={1.75} />, label: 'Practice' },
  { to: '/learn', icon: <BookOpen size={22} strokeWidth={1.75} />, label: 'Learn' },
  { to: '/profile', icon: <User size={22} strokeWidth={1.75} />, label: 'Profile' },
]
const I = { size: 20, strokeWidth: 1.75 }
const EXPLORE = [
  { to: '/tracks', icon: <RouteIcon {...I} />, label: 'Career tracks' },
  { to: '/languages', icon: <Globe2 {...I} />, label: 'World Voice' },
  { to: '/tools', icon: <SlidersHorizontal {...I} />, label: 'Tools' },
  { to: '/instruments', icon: <Piano {...I} />, label: 'Instruments' },
]

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3" aria-label="Sonaq home">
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
    <div className="mt-3 flex items-center gap-2">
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
  )
}

/** Full-screen flows hide the bottom nav. */
const NO_NAV = [/^\/auth/, /^\/onboarding/, /^\/session/, /^\/exercise\//, /^\/lesson\//, /^\/dev/]

function RequireOnboarded({ children }: { children: ReactNode }) {
  const onboarded = useUser((s) => s.profile.onboarded)
  return onboarded ? <>{children}</> : <Navigate to="/onboarding" replace />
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
          <Route path="/tools" element={<Tools />} />
          <Route path="/tools/tuner" element={<Tuner />} />
          <Route path="/tools/metronome" element={<MetronomeTool />} />
          <Route path="/tools/range" element={<RangeTool />} />
          <Route path="/tools/recorder" element={<RecorderTool />} />
          <Route path="/profile" element={<RequireOnboarded><Profile /></RequireOnboarded>} />
          <Route path="/instruments/*" element={<InstrumentsRouter />} />
          <Route path="/dev/ui" element={<Showcase />} />
          <Route path="/brand" element={<BrandKit />} />
          <Route path="/auth" element={<AuthScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/archive" element={<Archive />} />
          <Route path="/archive/:id" element={<ArchiveDetail />} />
          <Route path="/songs" element={<Songs />} />
          <Route path="/songs/:id" element={<SongDetail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </PageTransition>
      </Suspense>
      </div>
      {showNav && <BottomNav items={NAV} trailing={<ThemeIconButton />} />}
      <Toaster />
    </>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </ToastProvider>
  )
}
