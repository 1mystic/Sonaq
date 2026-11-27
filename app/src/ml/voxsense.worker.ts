/// <reference lib="webworker" />
// Runs the VoxSense-Tiny ONNX model off the main thread. onnxruntime-web is loaded lazily, so
// nothing heavy is fetched unless /models/voxsense-tiny.int8.onnx exists.
// Contract (ml/voxsense/config.py): inputs mel [1,97,64] raw log-mel, aux [1,97,2];
// outputs register_pos, register_logits, tech_logits, strain_logit.
import { AUX_CH, N_FRAMES, N_MELS, logMel } from './features'

type InMsg =
  | { type: 'init'; url: string }
  | { type: 'run'; id: number; audio: Float32Array; aux: Float32Array }
type OutMsg =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'result'; id: number; pos: number; regLogits: number[]; techLogits: number[]; strainLogit: number }
  | { type: 'fail'; id: number; message: string }

interface Tensor { data: Float32Array | number[] }
interface Session { run(feeds: Record<string, unknown>): Promise<Record<string, Tensor>> }
interface Ort {
  env: { wasm: { numThreads: number; wasmPaths?: string; proxy?: boolean } }
  InferenceSession: { create(buf: ArrayBuffer, opts?: unknown): Promise<Session> }
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => unknown
}

let ort: Ort | null = null
let session: Session | null = null
const post = (m: OutMsg) => (self as unknown as Worker).postMessage(m)

async function init(url: string): Promise<void> {
  // The runtime is loaded from /models/ort/ (copied from node_modules/onnxruntime-web/dist, see public/models/README.md)
  // instead of being bundled: its 15 MB wasm would otherwise land in the PWA precache and the main build.
  const base = new URL('ort/', url).toString()
  const mod = (await import(/* @vite-ignore */ `${base}ort.wasm.min.mjs`)) as Ort
  mod.env.wasm.wasmPaths = base
  mod.env.wasm.numThreads = 1 // no cross-origin isolation in a plain PWA / WebView
  const res = await fetch(url)
  if (!res.ok) throw new Error(`model fetch ${res.status}`)
  session = await mod.InferenceSession.create(await res.arrayBuffer(), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
  ort = mod
}

self.onmessage = async (e: MessageEvent<InMsg>) => {
  const m = e.data
  try {
    if (m.type === 'init') {
      await init(m.url)
      post({ type: 'ready' })
    } else if (session && ort) {
      const { data, frames } = logMel(m.audio)
      if (frames !== N_FRAMES) throw new Error(`expected ${N_FRAMES} frames, got ${frames}`)
      const out = await session.run({
        mel: new ort.Tensor('float32', data, [1, N_FRAMES, N_MELS]),
        aux: new ort.Tensor('float32', m.aux, [1, N_FRAMES, AUX_CH]),
      })
      post({
        type: 'result', id: m.id, pos: out.register_pos.data[0],
        regLogits: Array.from(out.register_logits.data), techLogits: Array.from(out.tech_logits.data),
        strainLogit: out.strain_logit.data[0],
      })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    post(m.type === 'init' ? { type: 'error', message } : { type: 'fail', id: (m as { id: number }).id, message })
  }
}
