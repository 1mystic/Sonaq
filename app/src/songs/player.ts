/**
 * AudioBuffer practice player: A-B loop, seek, speed 0.5-1.0 without pitch change,
 * transpose +-6 semitones, volume and a beat-grid click.
 * Uses a ScriptProcessorNode host (works in every WebView) around the pure StretchEngine.
 */
import { getAudioContext, getMasterGain, resumeAudio } from '@/audio'
import { StretchEngine } from './stretch'

const BLOCK = 4096

export interface PlayerState {
  playing: boolean
  rate: number
  semis: number
  loop: { a: number; b: number } | null
  click: boolean
  volume: number
}

type Listener = (s: PlayerState) => void

export class SongPlayer {
  readonly duration: number
  private engine: StretchEngine
  private ctx: AudioContext
  private node: ScriptProcessorNode | null = null
  private gain: GainNode
  private blocks: { time: number; pos: number }[] = []
  private pausedPos = 0
  private listeners = new Set<Listener>()
  private st: PlayerState = { playing: false, rate: 1, semis: 0, loop: null, click: false, volume: 1 }
  /** Called when playback reaches the end of the song (no loop). */
  onEnded?: () => void

  constructor(buffer: AudioBuffer) {
    this.ctx = getAudioContext()
    const chans: Float32Array[] = []
    for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) chans.push(buffer.getChannelData(c))
    this.engine = new StretchEngine(chans, buffer.sampleRate)
    this.duration = buffer.duration
    this.gain = this.ctx.createGain()
    this.gain.connect(getMasterGain())
  }

  get state(): PlayerState { return this.st }
  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }
  private emit() { this.listeners.forEach((l) => l(this.st)) }

  async play(): Promise<void> {
    if (this.st.playing) return
    await resumeAudio()
    if (this.pausedPos >= this.duration - 0.05) this.engine.seek(this.st.loop ? this.st.loop.a : 0)
    this.engine.clearFinished()
    this.blocks = []
    const node = this.ctx.createScriptProcessor(BLOCK, 0, 2)
    node.onaudioprocess = (e) => {
      const outs = [e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1)]
      const pos = this.engine.process(outs, e.outputBuffer.length)
      this.blocks.push({ time: e.playbackTime, pos })
      if (this.blocks.length > 4) this.blocks.shift()
      if (this.engine.finished && !this.st.loop) queueMicrotask(() => this.finish())
    }
    node.connect(this.gain)
    this.node = node
    this.st = { ...this.st, playing: true }
    this.emit()
  }

  private finish() {
    if (!this.st.playing) return
    this.pause()
    this.engine.seek(0)
    this.pausedPos = 0
    this.onEnded?.()
    this.emit()
  }

  pause(): void {
    if (!this.st.playing) return
    this.pausedPos = this.getPosition()
    this.node?.disconnect()
    if (this.node) this.node.onaudioprocess = null
    this.node = null
    // keep the engine where the listener heard the last sample
    this.engine.seek(this.pausedPos)
    this.st = { ...this.st, playing: false }
    this.emit()
  }

  toggle(): Promise<void> | void {
    return this.st.playing ? this.pause() : this.play()
  }

  seek(sec: number): void {
    const t = Math.max(0, Math.min(this.duration, sec))
    this.engine.seek(t)
    this.pausedPos = t
    this.blocks = []
    this.emit()
  }

  /** Position in seconds as currently audible. */
  getPosition(): number {
    if (!this.st.playing || !this.blocks.length) return this.st.playing ? this.engine.position() : this.pausedPos
    const now = this.ctx.currentTime
    let b = this.blocks[0]
    for (const x of this.blocks) if (x.time <= now) b = x
    const dt = Math.max(0, now - b.time)
    const r = this.engineRate()
    let p = b.pos + dt * r
    const loop = this.st.loop
    if (loop && p >= loop.b) p = loop.a + ((p - loop.a) % (loop.b - loop.a))
    return Math.min(this.duration, p)
  }
  private engineRate() { return this.st.rate }

  setRate(r: number): void {
    const v = Math.max(0.5, Math.min(1, r))
    this.engine.setRate(v)
    this.st = { ...this.st, rate: v }
    this.emit()
  }
  setTranspose(semis: number): void {
    const v = Math.max(-6, Math.min(6, Math.round(semis)))
    this.engine.setPitchSemis(v)
    this.st = { ...this.st, semis: v }
    this.emit()
  }
  setLoop(a: number | null, b?: number): void {
    if (a === null || b === undefined || b - a < 0.2) {
      this.engine.setLoop(null)
      this.st = { ...this.st, loop: null }
    } else {
      this.engine.setLoop(a, b)
      this.st = { ...this.st, loop: { a, b } }
    }
    this.emit()
  }
  setVolume(v: number): void {
    this.gain.gain.value = Math.max(0, Math.min(1.5, v))
    this.st = { ...this.st, volume: v }
    this.emit()
  }
  setBeats(beats: number[]): void { this.engine.setBeats(beats) }
  setClick(on: boolean): void {
    this.engine.setClick(on)
    this.st = { ...this.st, click: on }
    this.emit()
  }

  dispose(): void {
    this.pause()
    this.gain.disconnect()
    this.listeners.clear()
  }
}
