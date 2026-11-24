export type ClassValue = string | false | null | undefined | 0

/** Simple class joiner (no deps). */
export function cn(...parts: ClassValue[]): string {
  return parts.filter(Boolean).join(' ')
}
