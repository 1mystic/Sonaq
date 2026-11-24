/* Content aggregator. Each content pack file default-exports its data.
   Owners: techniques.ts / musicianship.ts / speech.ts (exercises), languages/*.ts,
   tracks.ts, lessons/*.ts. Keep imports here in sync when adding files. */
import type { Exercise, Lesson, LanguagePack, CareerTrack, LessonModule } from '@/types'
import techniques from './techniques'
import musicianship from './musicianship'
import speech from './speech'
import languages from './languages'
import tracks from './tracks'
import { lessons, modules } from './lessons'

export const languagePacks: LanguagePack[] = languages
export const careerTracks: CareerTrack[] = tracks
export const lessonModules: LessonModule[] = modules
export const allLessons: Lesson[] = lessons

export const allExercises: Exercise[] = [
  ...techniques,
  ...musicianship,
  ...speech,
  ...languages.flatMap((l) => l.exercises),
]

const exById = new Map(allExercises.map((e) => [e.id, e]))
const lessonById = new Map(allLessons.map((l) => [l.id, l]))
export const getExercise = (id: string) => exById.get(id)
export const getLesson = (id: string) => lessonById.get(id)
export const getTrack = (id: string) => careerTracks.find((t) => t.id === id)
