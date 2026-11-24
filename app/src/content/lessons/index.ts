import type { Lesson, LessonModule } from '@/types'
import voiceBasics from './voice-basics'
import pitchEar from './pitch-ear'
import rhythm from './rhythm'
import harmony from './harmony'
import toneStyle from './tone-style'
import speechActing from './speech-acting'

export const modules: LessonModule[] = [
  { id: 'voice-basics', title: 'Voice Basics', blurb: 'How your voice works, breath, registers and keeping it healthy.', icon: 'Mic' },
  { id: 'pitch-ear', title: 'Pitch & Ear', blurb: 'Hear it, match it, name it. Pitch, intervals and solfège.', icon: 'Ear' },
  { id: 'rhythm', title: 'Rhythm', blurb: 'Pulse, tempo, time signatures, subdivision and groove.', icon: 'Drum' },
  { id: 'harmony', title: 'Harmony', blurb: 'Scales, keys, chords, progressions and singing with others.', icon: 'Music' },
  { id: 'tone-style', title: 'Tone & Style', blurb: 'Timbre, resonance, vibrato, dynamics and genre sounds.', icon: 'Palette' },
  { id: 'speech-acting', title: 'Speech & Acting', blurb: 'Pace, inflection, character voices, dubbing and mic craft.', icon: 'Clapperboard' },
]

export const lessons: Lesson[] = [
  ...voiceBasics,
  ...pitchEar,
  ...rhythm,
  ...harmony,
  ...toneStyle,
  ...speechActing,
]
