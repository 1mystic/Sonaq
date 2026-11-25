import { ENV_FPS, buildEnvelope, pickWindow, shareSlug } from './cardRender'

let fails = 0
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.error('FAIL', m) } }

const sr = 8000
const x = new Float32Array(sr * 40)
for (let i = 20 * sr; i < 32 * sr; i++) x[i] = Math.sin(i * 0.05) * 0.8
for (let i = 0; i < 20 * sr; i++) x[i] = Math.sin(i * 0.05) * 0.05
const s = pickWindow([x], sr, 15)
ok(s >= 17 && s <= 20.5, `window start ${s}`)
ok(pickWindow([x], sr, 60) === 0, 'short audio starts at 0')
const env = buildEnvelope([x], sr, 20, 5)
ok(env.length === 5 * ENV_FPS, 'env length')
ok(Math.max(...env) <= 1 && env[10] > 0.5, 'env normalised')
ok(shareSlug('Tum Hi Ho!') === 'tum-hi-ho', 'slug')
if (fails) throw new Error(`${fails} share checks failed`)
console.log('share selftest ok')
