export * from './types'
export * from './seq'
export * from './theory'
export { KEYS_MODULES, KEYS_SONGS } from './data'
import { KEYS_MODULES, KEYS_SONGS } from './data'
import type { KeysLesson, KeysModule } from './types'

export const KEYS_LESSONS: (KeysLesson & { moduleId: string; index: number })[] = KEYS_MODULES.flatMap((m: KeysModule) =>
  m.lessons.map((l) => ({ ...l, moduleId: m.id, index: 0 })),
).map((l, i) => ({ ...l, index: i }))
export const getKeysLesson = (id: string) => KEYS_LESSONS.find((l) => l.id === id)
export const getKeysSong = (id: string) => KEYS_SONGS.find((s) => s.id === id)
