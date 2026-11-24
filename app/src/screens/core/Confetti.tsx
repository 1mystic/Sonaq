import { motion } from 'motion/react'

const COLORS = ['var(--color-ember)', 'var(--color-flare)', 'var(--color-violet)', 'var(--color-zone-whistle)']

/** CSS/motion-only celebration: small gradient dots bursting upward. Decorative. */
export function Confetti({ count = 28 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 h-0" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2
        const dist = 90 + ((i * 37) % 80)
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-0 rounded-full"
            style={{ width: 4 + (i % 3) * 4, height: 4 + (i % 3) * 4, background: COLORS[i % COLORS.length] }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist + 60, opacity: 0, scale: 1 }}
            transition={{ duration: 1.4 + (i % 5) * 0.12, ease: 'easeOut', delay: (i % 6) * 0.03 }}
          />
        )
      })}
    </div>
  )
}
