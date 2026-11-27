// VoxSense API. `getVoxSense()` returns an analyzer that uses the trained ONNX model when
// /models/voxsense-tiny.int8.onnx is deployed, and VoxSense Lite (pure DSP) otherwise.
// Dropping the model file into app/public/models/ is the only step needed to switch.
import { WINDOW_SAMPLES, buildAux } from './features'
import { analyzeLite } from './lite'
import { REGISTER_NAMES, TECH_NAMES } from './types'
import type { AnalyzeInput, TechName, VoxSenseAnalyzer, VoxSenseResult } from './types'

export const MODEL_FILE = 'models/voxsense-tiny.int8.onnx'

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
function softmax(v: number[]): number[] {
  const m = Math.max(...v)
  const e = v.map((x) => Math.exp(x - m))
  const s = e.reduce((a, b) => a + b, 0)
  return e.map((x) => x / s)
}

function modelUrl(): string {
  return new URL(`${import.meta.env.BASE_URL}${MODEL_FILE}`, typeof location !== 'undefined' ? location.href : 'http://localhost/').toString()
}

/** True only for a real model file: SPA hosts answer missing files with index.html (200), so check the type. */
async function modelPresent(url: string): Promise<boolean> {
  if (typeof fetch === 'undefined' || typeof Worker === 'undefined') return false
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' })
    if (!r.ok) return false
    const ct = r.headers.get('content-type') ?? ''
    if (ct.includes('text/html')) return false
    const len = Number(r.headers.get('content-length') ?? 0)
    return len === 0 || len > 100_000
  } catch {
    return false
  }
}

class LiteAnalyzer implements VoxSenseAnalyzer {
  readonly source = 'lite' as const
  async analyze(input: AnalyzeInput): Promise<VoxSenseResult> {
    return analyzeLite(input)
  }
  dispose(): void {}
}

interface ModelOut { pos: number; reg: number[]; tech: number[]; strain: number }

class ModelAnalyzer implements VoxSenseAnalyzer {
  readonly source = 'model' as const
  private nextId = 1
  private pending = new Map<number, (r: ModelOut | null) => void>()
  private dead = false
  private worker: Worker
  constructor(worker: Worker) {
    this.worker = worker
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data
      if (m.type === 'result') this.pending.get(m.id)?.({ pos: m.pos, reg: m.regLogits, tech: m.techLogits, strain: m.strainLogit })
      else if (m.type === 'fail') this.pending.get(m.id)?.(null)
      else return
      this.pending.delete(m.id)
    }
    worker.onerror = () => { this.dead = true; this.pending.forEach((f) => f(null)); this.pending.clear() }
  }

  async analyze(input: AnalyzeInput): Promise<VoxSenseResult> {
    const lite = analyzeLite(input)
    const a = input.audio
    if (this.dead || !a || a.length < WINDOW_SAMPLES || !input.frames.length || lite.confidence === 0) return lite
    const endT = input.frames[input.frames.length - 1].t
    const aux = buildAux(input.frames, endT, input.range ?? { lo: 48, hi: 72 })
    const audio = a.slice(a.length - WINDOW_SAMPLES)
    const id = this.nextId++
    const res = await new Promise<ModelOut | null>((resolve) => {
      this.pending.set(id, resolve)
      this.worker.postMessage({ type: 'run', id, audio, aux }, [audio.buffer, aux.buffer])
      setTimeout(() => { if (this.pending.delete(id)) resolve(null) }, 1500)
    })
    if (!res) return lite
    const probs = softmax(res.reg)
    const top = probs.indexOf(Math.max(...probs))
    const techniques = Object.fromEntries(TECH_NAMES.map((n, i) => [n, sigmoid(res.tech[i])])) as Record<TechName, number>
    return {
      register: { position: Math.min(1, Math.max(0, res.pos)), cls: REGISTER_NAMES[top] },
      techniques,
      strain: sigmoid(res.strain),
      confidence: Math.min(1, probs[top] * lite.confidence * 1.4 + 0.1),
      source: 'model',
    }
  }
  dispose(): void {
    this.dead = true
    this.worker.terminate()
    this.pending.forEach((f) => f(null))
    this.pending.clear()
  }
}

let shared: Promise<VoxSenseAnalyzer> | null = null

/** Resolves once per page load; later calls share the same analyzer. Never rejects (falls back to Lite). */
export function getVoxSense(): Promise<VoxSenseAnalyzer> {
  if (!shared) shared = create()
  return shared
}

async function create(): Promise<VoxSenseAnalyzer> {
  const url = modelUrl()
  if (!(await modelPresent(url))) return new LiteAnalyzer()
  try {
    const worker = new Worker(new URL('./voxsense.worker.ts', import.meta.url), { type: 'module' })
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('model load timeout')), 20000)
      worker.onmessage = (e: MessageEvent) => {
        if (e.data?.type === 'ready') { clearTimeout(t); resolve() }
        else if (e.data?.type === 'error') { clearTimeout(t); reject(new Error(e.data.message)) }
      }
      worker.onerror = () => { clearTimeout(t); reject(new Error('worker failed')) }
      worker.postMessage({ type: 'init', url })
    }).catch((e) => { worker.terminate(); throw e })
    return new ModelAnalyzer(worker)
  } catch {
    return new LiteAnalyzer()
  }
}
