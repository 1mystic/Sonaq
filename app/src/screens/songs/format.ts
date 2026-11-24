export function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function fmtSigned(n: number, unit = ''): string {
  return `${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(n)}${unit}`
}

export function titleFromFile(name: string): string {
  return name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled song'
}

export const SECTION_NAMES = ['Verse', 'Chorus', 'Bridge', 'Intro', 'Outro', 'Pre-chorus']
