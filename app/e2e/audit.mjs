/* Algorithm audit (Playwright + headless Chromium against the DEV server so import('/src/...') works).
   Usage:
     cd app && npx vite --port 5194 --strictPort &
     BASE=http://localhost:5194 PW_CHROMIUM_PATH=~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell node e2e/audit.mjs [section ...]
   Sections: pitch tuner synth metro songs stretch scoring cover archive voicemap ml lyrics engine indian
   The measurement code lives in e2e/audit.browser.mjs (served by vite, runs in the page). Exit 1 on any FAIL. */
import { chromium } from 'playwright'

const BASE = process.env.BASE ?? 'http://localhost:5194'
const only = process.argv.slice(2)
const SECTIONS = ['pitch', 'tuner', 'synth', 'metro', 'songs', 'stretch', 'scoring', 'cover', 'archive', 'voicemap', 'ml', 'lyrics', 'engine', 'indian']
const todo = only.length ? only : SECTIONS

// Fake microphone: getUserMedia returns a MediaStream fed by a controllable synthetic signal.
const STUB = () => {
  const st = { ctx: null, dest: null, spec: null, nodes: [] }
  window.__sig = st
  const teardown = () => { st.nodes.forEach((n) => { try { n.stop?.() } catch { /* */ } try { n.disconnect() } catch { /* */ } }); st.nodes = [] }
  const build = () => {
    teardown()
    if (!st.spec || !st.dest) return
    const { ctx, dest, spec } = st
    const g = ctx.createGain()
    g.gain.value = spec.gain ?? 0.3
    g.connect(dest)
    st.nodes.push(g)
    if (spec.type === 'harm') {
      const amps = spec.amps ?? [1, 0.6, 0.4, 0.25, 0.15, 0.1]
      const real = new Float32Array(amps.length + 1)
      const imag = new Float32Array(amps.length + 1)
      amps.forEach((a, i) => { imag[i + 1] = a })
      const o = ctx.createOscillator()
      o.setPeriodicWave(ctx.createPeriodicWave(real, imag))
      o.frequency.value = spec.f0 * Math.pow(2, (spec.cents ?? 0) / 1200)
      o.connect(g)
      o.start()
      st.nodes.push(o)
    } else if (spec.type === 'noise') {
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const d = b.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      const s = ctx.createBufferSource()
      s.buffer = b; s.loop = true
      s.connect(g)
      s.start()
      st.nodes.push(s)
    }
  }
  window.__setSignal = (spec) => { st.spec = spec; build() }
  navigator.mediaDevices.getUserMedia = async () => {
    if (!st.ctx) st.ctx = new AudioContext()
    await st.ctx.resume()
    st.dest = st.ctx.createMediaStreamDestination()
    build()
    return st.dest.stream
  }
}

const PROFILE = {
  name: 'Alex', goals: ['sing-better'], trackId: 'pop-singer', experience: 'some', voiceType: 'baritone',
  range: { low: 'G2', high: 'G4' }, comfortable: { low: 'A2', high: 'E4' }, baseline: { pitchCents: 30, rhythmMs: 60, earScore: 0.8 },
  dailyMinutes: 20, languages: ['en'], toneDeafConcern: false, createdAt: 1700000000000, onboarded: true,
}

const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'],
})
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['microphone'] })
await ctx.addInitScript(STUB)
const page = await ctx.newPage()
const pageErrors = []
const netErrors = []
page.on('pageerror', (e) => pageErrors.push(e.message))
page.on('response', (r) => { if (r.status() >= 400) netErrors.push(`${r.status()} ${r.url()}`) })
await page.goto(BASE + '/#/welcome')
await page.evaluate((p) => {
  localStorage.setItem('sonaq-user', JSON.stringify({ version: 1, state: { profile: p } }))
}, PROFILE)

let fails = 0
let total = 0
const out = (r) => {
  total++
  if (!r.pass) fails++
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(8)} ${r.name.padEnd(54)} ${String(r.value).padEnd(26)} tol ${r.tol}${r.note ? '  // ' + r.note : ''}`)
}

for (const sec of todo) {
  if (sec === 'tuner') {
    await runTuner(out)
    continue
  }
  console.log(`--- ${sec}`)
  try {
    const exec = () => page.evaluate(async (s) => {
      const m = await import((s === 'indian' ? '/e2e/audit.indian.mjs?' : '/e2e/audit.browser.mjs?') + Date.now())
      return await m.run(s)
    }, sec)
    // vite's first dependency optimisation can reload the page once: wait and retry
    const res = await exec().catch(async (e) => {
      if (!/context was destroyed|navigation/i.test(e.message)) throw e
      await page.waitForLoadState('load')
      await page.waitForTimeout(1500)
      return exec()
    })
    res.forEach(out)
  } catch (e) {
    fails++
    console.log(`FAIL  ${sec} threw: ${e.message.split('\n')[0]}`)
  }
}
if (pageErrors.length) { console.log('page errors:', pageErrors.slice(0, 5)); fails++ }
const badNet = netErrors.filter((u) => !/voxsense|\.onnx|favicon|sw\.js|dev-sw/.test(u))
if (badNet.length) console.log('network errors:', badNet.slice(0, 5))
console.log(`\n${total - fails}/${total} passed`)
await browser.close()
process.exit(fails ? 1 : 0)

async function runTuner(report) {
  console.log('--- tuner UI')
  const p = await ctx.newPage()
  await p.goto(BASE + '/#/welcome')
  await p.evaluate((pr) => localStorage.setItem('sonaq-user', JSON.stringify({ version: 1, state: { profile: pr } })), PROFILE)
  await p.goto(BASE + '/#/instruments/tuner')
  await p.reload()
  await p.waitForTimeout(800)
  await p.getByRole('button', { name: /listen/i }).first().click()
  const cases = [
    { name: 'A2 110 Hz', f0: 110, cents: 0, note: 'A', oct: '2', exp: 0 },
    { name: 'E4 +20c', f0: 329.6276, cents: 20, note: 'E', oct: '4', exp: 20 },
    { name: 'A2 -30c', f0: 110, cents: -30, note: 'A', oct: '2', exp: -30 },
  ]
  for (const c of cases) {
    await p.evaluate((s) => window.__setSignal({ type: 'harm', ...s }), { f0: c.f0, cents: c.cents })
    await p.waitForTimeout(1500)
    const txt = await p.locator('body').innerText()
    const ct = /([+-]?\d+) ct/.exec(txt)
    const oct = /Oct (-?\d+)/i.exec(txt)
    const hz = /(\d+\.\d) Hz/i.exec(txt)
    const cents = ct ? parseInt(ct[1], 10) : NaN
    report({ id: 'tuner', name: `${c.name}: cents on screen`, value: `${cents} ct, Oct ${oct?.[1]}, ${hz?.[1]} Hz`, tol: '+-3 ct, octave exact', pass: Math.abs(cents - c.exp) <= 3 && oct?.[1] === c.oct })
    const hasNote = new RegExp(`(^|\\s)${c.note}(\\s|$)`).test(txt)
    report({ id: 'tuner', name: `${c.name}: note letter shown`, value: hasNote ? c.note : 'missing', tol: 'exact', pass: hasNote })
  }
  await p.evaluate(() => window.__setSignal(null))
  await p.waitForTimeout(800)
  const txt = await p.locator('body').innerText()
  report({ id: 'tuner', name: 'silence shows no pitch', value: /-- ct/.test(txt) ? '-- ct' : 'pitch shown', tol: 'exact', pass: /-- ct/.test(txt) })
  await p.close()
}
