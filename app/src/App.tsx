/* App shell + routes. Owned by lead. Screen files are owned by Wave 2 agents;
   each path below MUST default-export a React component. HashRouter = works in Capacitor (file://). */
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Home as HomeIcon, Dumbbell, BookOpen, User } from 'lucide-react'
import { BottomNav, ToastProvider, Toaster } from '@/ui'
import { useUser, useProgress } from '@/store'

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
const Instruments = lazy(() => import('@/screens/Instruments'))
const Showcase = lazy(() => import('@/ui/Showcase'))

const NAV = [
  { to: '/', icon: <HomeIcon size={22} strokeWidth={1.75} />, label: 'Home', end: true },
  { to: '/practice', icon: <Dumbbell size={22} strokeWidth={1.75} />, label: 'Practice' },
  { to: '/learn', icon: <BookOpen size={22} strokeWidth={1.75} />, label: 'Learn' },
  { to: '/profile', icon: <User size={22} strokeWidth={1.75} />, label: 'Profile' },
]
/** Full-screen flows hide the bottom nav. */
const NO_NAV = [/^\/onboarding/, /^\/session/, /^\/exercise\//, /^\/lesson\//, /^\/dev/]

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
  const showNav = !NO_NAV.some((r) => r.test(pathname))

  return (
    <>
      <Suspense fallback={<div className="bg-app min-h-dvh" />}>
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
          <Route path="/instruments" element={<Instruments />} />
          <Route path="/dev/ui" element={<Showcase />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {showNav && <BottomNav items={NAV} />}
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
