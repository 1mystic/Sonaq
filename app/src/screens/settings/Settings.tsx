import { useEffect, useState } from 'react'
import { Accessibility, Database, Info, Palette, Plug, Target, UserRound, Volume2 } from 'lucide-react'
import { Screen, TopBar, cn } from '@/ui'
import { useAccount } from './account'
import { AccountSection } from './AccountSection'
import { AppearanceSection, PracticeSection } from './AppearancePractice'
import { AccessibilitySection, AudioSection } from './AudioSection'
import { AboutSection, DataSection } from './DataAbout'
import { ConnectorsSection } from './ConnectorsSection'

const NAV = [
  { id: 'account', label: 'Account', icon: <UserRound /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette /> },
  { id: 'practice', label: 'Practice and coaching', icon: <Target /> },
  { id: 'audio', label: 'Audio and microphone', icon: <Volume2 /> },
  { id: 'connectors', label: 'Connected services', icon: <Plug /> },
  { id: 'accessibility', label: 'Accessibility', icon: <Accessibility /> },
  { id: 'data', label: 'Data and privacy', icon: <Database /> },
  { id: 'about', label: 'About', icon: <Info /> },
]

export default function Settings() {
  const acc = useAccount()
  const [active, setActive] = useState('account')

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => { const v = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id) },
      { rootMargin: '-15% 0px -70% 0px' },
    )
    NAV.forEach((n) => { const el = document.getElementById(n.id); if (el) io.observe(el) })
    return () => io.disconnect()
  }, [])

  const go = (id: string) => {
    setActive(id)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <Screen width="app">
      {acc.bridge}
      <TopBar title="Settings" />
      <div className="mt-2 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <nav aria-label="Settings sections" className="sticky top-4 hidden lg:block">
          <ul className="flex flex-col gap-1">
            {NAV.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => go(n.id)} aria-current={active === n.id ? 'true' : undefined}
                  className={cn('interactive flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-body', active === n.id ? 'surface-2 font-semibold text-fg' : 'text-fg-2')}>
                  <span className="[&>svg]:size-5" aria-hidden>{n.icon}</span>{n.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mx-auto flex min-w-0 max-w-3xl flex-col gap-8 pb-8 lg:mx-0 lg:max-w-none">
          <AccountSection acc={acc} />
          <AppearanceSection />
          <PracticeSection />
          <AudioSection />
          <ConnectorsSection />
          <AccessibilitySection />
          <DataSection />
          <AboutSection />
        </div>
      </div>
    </Screen>
  )
}
