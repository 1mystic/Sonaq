import { psolaShiftGen, trackPitchGen } from './psola'

type Req =
  | { id: number; type: 'track'; x: Float32Array; sr: number; hz: number }
  | { id: number; type: 'shift'; x: Float32Array; sr: number; midi: (number | null)[]; hz: number; ratios: Float32Array }

const post = (m: unknown, tr?: Transferable[]) => (self as unknown as Worker).postMessage(m, tr ?? [])

self.onmessage = (e: MessageEvent<Req>) => {
  const r = e.data
  try {
    const g = r.type === 'track' ? trackPitchGen(r.x, r.sr, r.hz) : psolaShiftGen(r.x, r.sr, r.midi, r.hz, r.ratios)
    for (;;) {
      const s = g.next()
      if (s.done) {
        const v = s.value
        post({ id: r.id, result: v }, v instanceof Float32Array ? [v.buffer] : [])
        return
      }
      post({ id: r.id, progress: s.value })
    }
  } catch (err) {
    post({ id: r.id, error: err instanceof Error ? err.message : String(err) })
  }
}
