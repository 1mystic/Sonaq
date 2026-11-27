/* Logical parent of a route, used by BackButton when there is no in-app history to pop. */
const TOP = new Set(['/settings', '/profile', '/tracks', '/instruments', '/studio', '/practice', '/learn', '/auth', '/brand', '/session', '/onboarding', '/songs', '/archive'])

export function parentOf(pathname: string): string {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (p === '/') return '/'
  if (p === '/songs' || p === '/archive') return '/studio'
  if (/^\/songs\/[^/]+\/(learn|lyrics)$/.test(p)) return p.replace(/\/(learn|lyrics)$/, '')
  if (p === '/connectors/youtube') return '/connectors'
  if (/^\/connectors\/youtube\/sing\//.test(p)) return '/connectors/youtube'
  if (p === '/connectors') return '/profile'
  if (p === '/voice-map') return '/profile'
  if (p === '/languages') return '/learn'
  if (TOP.has(p)) return '/'
  if (p.startsWith('/lesson/')) return '/learn'
  if (p.startsWith('/exercise/')) return '/practice'
  if (p.startsWith('/instruments/')) {
    const parts = p.split('/').filter(Boolean) // instruments, tool, ...
    return '/' + parts.slice(0, -1).join('/')
  }
  const parts = p.split('/').filter(Boolean)
  if (parts.length > 1) return '/' + parts[0]
  return '/'
}

/** True when react-router has an in-app entry to go back to (history.state.idx is set by the router). */
export function hasInAppHistory(): boolean {
  const idx = (window.history.state as { idx?: number } | null)?.idx
  return typeof idx === 'number' && idx > 0
}
