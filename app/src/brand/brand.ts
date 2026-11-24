/** Resona brand constants. Prefer CSS tokens in UI; these are for canvas, manifest and asset use. */
export const apricot = { 50: '#FBF7F3', 200: '#EFDCCB', 400: '#D8AD8C', '400Light': '#D49B74', 600: '#A47E60' } as const
export const ramp = [apricot[50], apricot[200], apricot[400], apricot[600]] as const
export const canvas = { dark: '#0C0D11', light: '#ECEDF0' } as const
export const tokens = { ember: apricot[50], flare: apricot[200], violet: apricot[400], iris: apricot[600] } as const
export const brandName = 'Resona'
export const tagline = 'Train the voice that moves you.'
/** Logo geometry on a 48 grid: a stem plus two concentric arcs (a voice resonating). */
export const markGeometry = { viewBox: 48, stroke: 4.5, stem: 'M16 14V34', arcs: [9, 17], arcSweepDeg: 52, cx: 16, cy: 24 } as const
export const usage = { minMarkPx: 16, minWordmarkPx: 20, clearSpace: '1/2 mark height', iconStroke: 1.75 } as const
