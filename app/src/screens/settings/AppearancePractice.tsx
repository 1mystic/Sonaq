import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Layers, Mic, Palette, Play, Target } from 'lucide-react'
import { Button, Chip, LangBadge, SegmentedControl, ToggleSwitch, useToast } from '@/ui'
import { useProgress, useSettings, useUser, applyAppearance } from '@/store'
import { careerTracks, languagePacks } from '@/content'
import { playNote } from '@/audio'
import type { LangCode } from '@/types'
import { ActionRow, Group, Row } from './parts'

export function AppearanceSection() {
  const s = useSettings()
  const set = (p: Parameters<typeof s.set>[0]) => { s.set(p); queueMicrotask(applyAppearance) }
  return (
    <Group id="appearance" title="Appearance" icon={<Palette />}>
      <Row label="Theme" desc="Match your device or pick one" stack>
        <SegmentedControl className="w-full sm:max-w-sm" aria-label="Theme" value={s.theme} onChange={(v) => set({ theme: v })}
          options={[{ value: 'system', label: 'System' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
      </Row>
      <Row label="Reduce motion" desc="Minimise animations and transitions" stack>
        <SegmentedControl className="w-full sm:max-w-sm" aria-label="Reduce motion" value={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })}
          options={[{ value: 'system', label: 'System' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
      </Row>
      <Row label="Text size" desc="Scales text across the whole app" stack>
        <SegmentedControl className="w-full sm:max-w-sm" aria-label="Text size" value={String(s.textScale) as '0.9' | '1' | '1.1' | '1.2'}
          onChange={(v) => set({ textScale: Number(v) as 0.9 | 1 | 1.1 | 1.2 })}
          options={[{ value: '0.9', label: 'Small' }, { value: '1', label: 'Default' }, { value: '1.1', label: 'Large' }, { value: '1.2', label: 'XL' }]} />
      </Row>
      <Row label="Compact density" desc="Tighter spacing in lists">
        <ToggleSwitch checked={s.compact} onChange={(v) => set({ compact: v })} label="Compact density" />
      </Row>
    </Group>
  )
}

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function PracticeSection() {
  const nav = useNavigate()
  const { toast } = useToast()
  const s = useSettings()
  const profile = useUser((u) => u.profile)
  const patch = useUser((u) => u.patch)
  const track = careerTracks.find((t) => t.id === profile.trackId)
  const [timbreBusy, setTimbreBusy] = useState(false)

  const toggleLang = (c: LangCode) => {
    { const cur = profile.languages ?? []; patch({ languages: cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c] }) }
    void useProgress.getState().regenerateToday()
  }
  const preview = () => {
    try { setTimbreBusy(true); playNote('A3', 1.2, { timbre: s.referenceTimbre }); setTimeout(() => setTimbreBusy(false), 1200) } catch { toast('Audio is not available here', 'warn'); setTimbreBusy(false) }
  }
  const setReminder = async (enabled: boolean) => {
    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try { await Notification.requestPermission() } catch { /* ignore */ }
    }
    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'denied') toast('Notifications are blocked in your browser. Your reminder is saved.', 'info')
    s.set({ reminder: { ...s.reminder, enabled } })
  }
  const toggleDay = (d: number) => {
    const cur = s.reminder?.days ?? []
    const days = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()
    s.set({ reminder: { ...s.reminder, days } })
  }

  return (
    <Group id="practice" title="Practice and coaching" icon={<Target />}>
      <Row label="Daily goal" desc="Your plan is rebuilt to fit this time" stack>
        <SegmentedControl className="w-full sm:max-w-sm" aria-label="Daily goal in minutes" value={String(profile.dailyMinutes) as '10' | '20' | '30' | '45'}
          onChange={(v) => { patch({ dailyMinutes: Number(v) as 10 | 20 | 30 | 45 }); void useProgress.getState().regenerateToday(); toast('Daily goal updated', 'ok') }}
          options={(['10', '20', '30', '45'] as const).map((m) => ({ value: m, label: `${m} min` }))} />
      </Row>
      <ActionRow icon={<Layers />} label="Career track" value={track?.title} desc="Choose the path your plan follows" onClick={() => nav('/tracks')} />
      <Row label="Languages to explore" stack>
        <div className="flex flex-wrap gap-2">
          {languagePacks.map((l) => (
            <Chip key={l.code} selected={(profile.languages ?? []).includes(l.code)} onClick={() => toggleLang(l.code)}>
              <LangBadge code={l.code} size="sm" /> {l.name}
            </Chip>
          ))}
        </div>
      </Row>
      <ActionRow icon={<Mic />} label="Re-test my range" desc="Find your comfortable notes again" onClick={() => nav('/onboarding?step=range')} />
      <Row label="Pitch labels" desc="Note names: C D E, Sa Re Ga, or Do Re Mi" stack>
        <SegmentedControl className="w-full sm:max-w-sm" aria-label="Pitch labels" value={s.pitchLabels} onChange={(v) => s.set({ pitchLabels: v })}
          options={[{ value: 'note', label: 'Note' }, { value: 'sargam', label: 'Sargam' }, { value: 'solfege', label: 'Solfege' }]} />
      </Row>
      <Row label="Reference sound" desc="The tone used when the app plays a note to match" stack>
        <SegmentedControl className="w-full sm:max-w-xs" aria-label="Reference sound" value={s.referenceTimbre} onChange={(v) => s.set({ referenceTimbre: v })}
          options={[{ value: 'piano', label: 'Piano' }, { value: 'voice', label: 'Voice' }, { value: 'sine', label: 'Sine' }]} />
        <Button size="sm" variant="surface" icon={<Play />} disabled={timbreBusy} onClick={preview}>Preview</Button>
      </Row>
      <Row label="Show target note hints" desc="Display the note you are aiming for by default">
        <ToggleSwitch checked={s.showTargetHints} onChange={(v) => s.set({ showTargetHints: v })} label="Show target note hints" />
      </Row>
      <Row label="Practice reminders" desc="Saved on this device. Native reminders on mobile are coming later.">
        <ToggleSwitch checked={s.reminder.enabled} onChange={setReminder} label="Practice reminders" />
      </Row>
      {s.reminder.enabled && (
        <Row label="Reminder schedule" stack>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-meta text-fg-2">
              <Bell className="size-4" aria-hidden /> Time
              <span className="field inline-flex h-11 items-center rounded-lg px-3">
                <input type="time" value={s.reminder.time} aria-label="Reminder time" onChange={(e) => e.target.value && s.set({ reminder: { ...s.reminder, time: e.target.value } })} className="bg-transparent text-body text-fg outline-none" />
              </span>
            </label>
            <div className="flex gap-1.5" role="group" aria-label="Reminder days">
              {DAYS.map((d, i) => (
                <Chip key={i} selected={(s.reminder?.days ?? []).includes(i)} aria-label={DAY_NAMES[i]} onClick={() => toggleDay(i)} className="w-8 justify-center px-0">{d}</Chip>
              ))}
            </div>
          </div>
        </Row>
      )}
    </Group>
  )
}
