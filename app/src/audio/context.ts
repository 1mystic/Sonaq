let ctx: AudioContext | null = null
let master: GainNode | null = null

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext }

/** Single lazy shared AudioContext. Throws if Web Audio is unavailable (SSR / old browser). */
export function getAudioContext(): AudioContext {
  if (ctx) return ctx
  if (typeof window === 'undefined') throw new Error('Audio is only available in the browser.')
  const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext
  if (!Ctor) throw new Error('Web Audio is not supported in this browser.')
  ctx = new Ctor({ latencyHint: 'interactive' })
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.knee.value = 24
  comp.ratio.value = 3
  comp.attack.value = 0.005
  comp.release.value = 0.2
  master = ctx.createGain()
  master.gain.value = 0.8
  master.connect(comp)
  comp.connect(ctx.destination)
  return ctx
}

/** Node all synth/metronome output should connect to (gain → compressor → destination). */
export function getMasterGain(): GainNode {
  getAudioContext()
  return master as GainNode
}

export function setMasterVolume(v: number): void {
  getMasterGain().gain.value = Math.max(0, Math.min(1, v))
}

/** Call from a user gesture (tap) to unlock audio on iOS/Android. Safe to call repeatedly. */
export async function resumeAudio(): Promise<void> {
  const c = getAudioContext()
  if (c.state !== 'running') {
    try {
      await c.resume()
    } catch {
      /* needs a gesture; caller can retry */
    }
  }
}
