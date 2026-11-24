import type { ReactNode } from 'react'
import {
  AudioLines, Briefcase, Clapperboard, Drama, Film, Flower2, Guitar, Heart, Mic, Music4, Piano, Podcast, Sparkles, Sprout, Users, Music,
} from 'lucide-react'

const MAP: Record<string, typeof Heart> = {
  Heart, Mic2: Mic, Mic, Guitar, Piano, Music4, Drama, Users, Flower2, Sparkles, AudioLines, Clapperboard, Film, Podcast, Sprout, Briefcase,
}

/** Resolve a lucide icon name from content (CareerTrack.icon) to an element. */
export function trackIcon(name: string | undefined, size = 24): ReactNode {
  const I = (name && MAP[name]) || Music
  return <I size={size} strokeWidth={1.75} aria-hidden />
}
