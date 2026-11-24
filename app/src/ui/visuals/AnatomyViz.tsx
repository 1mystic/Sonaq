import { useId } from 'react'
import { AccentDefs } from './shared'

export type AnatomyFocus = 'diaphragm' | 'larynx' | 'folds' | 'resonators' | 'posture'
const TITLES: Record<AnatomyFocus, string> = {
  diaphragm: 'Diaphragm: the breath engine',
  larynx: 'Larynx: the voice box',
  folds: 'Vocal folds (seen from above)',
  resonators: 'Resonators: chest, throat, mouth, nose',
  posture: 'Posture: stacked and free',
}

const OUT = 'var(--color-fg-3)'
const FILL = 'var(--color-ink-800)'

export function AnatomyViz({ focus, className }: { focus: AnatomyFocus; className?: string }) {
  const id = useId().replace(/:/g, '')
  const hl = `url(#${id})`
  return (
    <svg viewBox="0 0 200 160" className={className ?? 'w-full'} role="img" aria-label={`${TITLES[focus]} (illustration)`}>
      <defs><AccentDefs id={id} /></defs>
      {focus === 'diaphragm' && (
        <g>
          <path d="M60 20 C60 8 140 8 140 20 L152 100 C152 128 130 148 100 148 C70 148 48 128 48 100 Z" fill={FILL} stroke={OUT} strokeWidth={1.5} />
          <ellipse cx={80} cy={64} rx={20} ry={32} fill="none" stroke={OUT} strokeWidth={1.5} />
          <ellipse cx={120} cy={64} rx={20} ry={32} fill="none" stroke={OUT} strokeWidth={1.5} />
          <path d="M52 104 C70 84 130 84 148 104" fill="none" stroke={hl} strokeWidth={5} strokeLinecap="round" />
          <path d="M100 118 L100 134 M94 128 L100 136 L106 128" stroke={hl} strokeWidth={2} fill="none" strokeLinecap="round" />
          <text x={100} y={80} textAnchor="middle" fontSize={9} fill="var(--color-fg-2)">lungs</text>
        </g>
      )}
      {focus === 'larynx' && (
        <g>
          <path d="M70 10 L70 150 M130 10 L130 150" stroke={OUT} strokeWidth={1.5} fill="none" />
          <path d="M70 10 C70 30 90 36 100 36 C110 36 130 30 130 10" fill={FILL} stroke={OUT} strokeWidth={1.5} />
          <path d="M84 60 L100 52 L116 60 L116 92 L100 100 L84 92 Z" fill={FILL} stroke={hl} strokeWidth={3} strokeLinejoin="round" />
          <path d="M92 76 L108 76" stroke={hl} strokeWidth={3} strokeLinecap="round" />
          <path d="M92 118 L108 118 M92 126 L108 126 M92 134 L108 134" stroke={OUT} strokeWidth={1.5} />
          <text x={140} y={78} fontSize={9} fill="var(--color-fg-2)">larynx</text>
          <text x={140} y={128} fontSize={9} fill="var(--color-fg-3)">windpipe</text>
        </g>
      )}
      {focus === 'folds' && (
        <g>
          <ellipse cx={100} cy={80} rx={64} ry={52} fill={FILL} stroke={OUT} strokeWidth={1.5} />
          <path d="M44 80 C70 58 92 60 100 62 C108 60 130 58 156 80 C130 76 108 74 100 74 C92 74 70 76 44 80 Z" fill="none" stroke={hl} strokeWidth={3.5} strokeLinejoin="round" />
          <path d="M44 80 C70 102 92 100 100 98 C108 100 130 102 156 80 C130 84 108 86 100 86 C92 86 70 84 44 80 Z" fill="none" stroke={hl} strokeWidth={3.5} strokeLinejoin="round" />
          <text x={100} y={38} textAnchor="middle" fontSize={9} fill="var(--color-fg-3)">front</text>
          <text x={100} y={132} textAnchor="middle" fontSize={9} fill="var(--color-fg-3)">back</text>
          <text x={100} y={83} textAnchor="middle" fontSize={8} fill="var(--color-fg-2)">glottis</text>
        </g>
      )}
      {focus === 'resonators' && (
        <g>
          <path d="M70 20 C70 6 130 6 130 22 C130 38 144 50 140 66 L128 70 L128 84 C140 96 142 128 140 150 L60 150 C58 128 60 96 72 84 L72 64 C64 50 70 36 70 20 Z" fill={FILL} stroke={OUT} strokeWidth={1.5} />
          <circle cx={100} cy={32} r={12} fill="none" stroke={hl} strokeWidth={2.5} /><text x={150} y={34} fontSize={9} fill="var(--color-fg-2)">nasal</text>
          <circle cx={100} cy={58} r={11} fill="none" stroke={hl} strokeWidth={2.5} /><text x={150} y={60} fontSize={9} fill="var(--color-fg-2)">mouth</text>
          <circle cx={100} cy={84} r={9} fill="none" stroke={hl} strokeWidth={2.5} /><text x={150} y={86} fontSize={9} fill="var(--color-fg-2)">throat</text>
          <circle cx={100} cy={122} r={18} fill="none" stroke={hl} strokeWidth={2.5} /><text x={150} y={124} fontSize={9} fill="var(--color-fg-2)">chest</text>
        </g>
      )}
      {focus === 'posture' && (
        <g>
          <line x1={100} y1={8} x2={100} y2={152} stroke={hl} strokeWidth={1.5} strokeDasharray="3 4" />
          <circle cx={100} cy={26} r={14} fill={FILL} stroke={OUT} strokeWidth={1.5} />
          <path d="M100 42 L100 92 M100 52 C84 56 76 70 74 92 M100 52 C116 56 124 70 126 92 M100 92 L88 148 M100 92 L112 148" fill="none" stroke={OUT} strokeWidth={4} strokeLinecap="round" />
          {[[100, 26], [100, 52], [100, 92], [100, 148]].map(([x, y]) => <circle key={y} cx={x} cy={y} r={4} fill={hl} />)}
          <text x={116} y={30} fontSize={9} fill="var(--color-fg-2)">ear</text>
          <text x={116} y={56} fontSize={9} fill="var(--color-fg-2)">shoulder</text>
          <text x={116} y={96} fontSize={9} fill="var(--color-fg-2)">hip</text>
          <text x={118} y={150} fontSize={9} fill="var(--color-fg-2)">ankle</text>
        </g>
      )}
    </svg>
  )
}
