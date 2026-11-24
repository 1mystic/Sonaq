/** Types for the Keys (Sunleaf) course. Notes use scientific pitch ("C4" = Middle C). */

export type KeysLabelMode = 'none' | 'names' | 'sargam'
export type Clef = 'treble' | 'bass'

export type KeysVisual =
  | { type: 'fingers' }
  | { type: 'keys'; start: string; end: string; hl: string; labels?: KeysLabelMode; fingers?: string }
  | { type: 'staff'; clef: Clef; time?: [number, number]; seq: string }
  | { type: 'grand'; treble: string; bass: string }
  | { type: 'beats' }
  | { type: 'values' }
  | { type: 'dynamics' }
  | { type: 'circle' }
  | { type: 'intervals' }
  | { type: 'thaats' }
  | { type: 'bendDemo' }
  | { type: 'styleFlow' }

export interface KeysMcqItem { q: string; options: string[]; answer: number; explain: string }

export type KeysTask =
  /** Press the keys in `seq`. "+" joins chord notes; `fingers` is an optional space separated finger number per step. */
  | { type: 'play'; prompt: string; seq: string; fingers?: string; studio?: boolean }
  | { type: 'mcq'; items: KeysMcqItem[] }
  /** Staff reading quiz: a random note from `pool` is shown `count` times. */
  | { type: 'quiz'; clef: Clef; pool: string; count: number }
  | { type: 'done'; prompt: string }

export interface KeysLesson {
  id: string
  title: string
  mins: number
  /** Markdown-ish: paragraphs, "- " bullets, "1. " lists, **bold**, *italic*, "> " callout paragraphs. */
  body: string
  visual?: KeysVisual | null
  /** Id of a related song (play-along link). */
  song?: string
  task: KeysTask
}

export interface KeysModule { id: string; title: string; blurb: string; lessons: KeysLesson[] }

export interface KeysSong {
  id: string
  title: string
  composer: string
  level: 1 | 2 | 3
  key: string
  time: [number, number]
  /** Beats of a pickup (anacrusis) bar, if any. */
  pickup?: number
  bpm: number
  labels: KeysLabelMode
  tip: string
  /** Sequence string, see parseSeq(). "R:n" is a rest of n beats. */
  notes: string
  /** One chord symbol (or several, space separated) per bar. */
  chords?: string[]
}

export interface SeqItem {
  /** Note name as written ("C4", "F#5") or "R" for a rest. */
  n: string
  /** Length in beats (quarter = 1). */
  d: number
  /** MIDI number, null for rests. */
  m: number | null
}

export interface ChordType { id: string; name: string; iv: number[] }
