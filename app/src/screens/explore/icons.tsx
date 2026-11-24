import type { ReactElement } from 'react'
import {
  AudioLines, Briefcase, BookOpen, Brain, Clapperboard, Drama, Drum, Ear, Film, Flame, Globe, Guitar, Heart, Languages,
  MessageSquare, Mic, Music, Palette, Piano, Podcast, Sparkles, Sprout, Timer, Users, Waves, Wind, Zap,
} from 'lucide-react'
import type { Category } from '@/types'

const MAP: Record<string, ReactElement> = {
  AudioLines: <AudioLines />, BookOpen: <BookOpen />, Clapperboard: <Clapperboard />, Drama: <Drama />, Drum: <Drum />,
  Briefcase: <Briefcase />, Ear: <Ear />, Film: <Film />, Guitar: <Guitar />, Heart: <Heart />, Mic: <Mic />, Music: <Music />, Palette: <Palette />,
  Piano: <Piano />, Podcast: <Podcast />, Sparkles: <Sparkles />, Sprout: <Sprout />, Users: <Users />,
}
/** Resolve a lucide icon by name from a small local map. */
export const iconByName = (name: string): ReactElement => MAP[name] ?? <Music />

const CAT: Record<Category, ReactElement> = {
  warmup: <Flame />, breath: <Wind />, register: <Waves />, pitch: <Music />, rhythm: <Timer />, ear: <Ear />,
  tone: <Palette />, agility: <Zap />, diction: <MessageSquare />, speech: <Mic />, multilingual: <Languages />,
  cooldown: <Heart />, acting: <Drama />,
}
export const categoryIcon = (c: Category): ReactElement => CAT[c] ?? <Brain />
export const GlobeIcon = Globe

export const CATEGORY_LABEL: Record<Category, string> = {
  warmup: 'Warm-up', breath: 'Breath', register: 'Register', pitch: 'Pitch', rhythm: 'Rhythm', ear: 'Ear', tone: 'Tone',
  agility: 'Agility', diction: 'Diction', speech: 'Speech', multilingual: 'Languages', cooldown: 'Cool-down', acting: 'Acting',
}

export const BCP47: Record<string, string> = {
  ja: 'ja-JP', hi: 'hi-IN', zh: 'zh-CN', ko: 'ko-KR', es: 'es-ES', it: 'it-IT', fr: 'fr-FR', la: 'la', en: 'en-US',
  de: 'de-DE', ar: 'ar-SA', ta: 'ta-IN', pt: 'pt-PT',
}

export const mins = (sec: number) => Math.max(1, Math.round(sec / 60))
