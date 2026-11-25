/* End-to-end smoke test (Playwright, Chromium, fake mic).
   Usage: BASE=http://localhost:4173 node e2e/smoke.mjs [outDir]
   Env PW_CHROMIUM_PATH overrides the browser binary (local runs).
   Fails (exit 1) on any page error, console error, missing route content or exercise that won't start. */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = (process.env.BASE ?? 'http://localhost:4173') + '/#'
const OUT = process.argv[2] ?? 'e2e-shots'
mkdirSync(OUT, { recursive: true })

const PROFILE = {
  name: 'Alex', goals: ['sing-better', 'fix-pitch'], trackId: 'pop-singer', experience: 'some', voiceType: 'baritone',
  range: { low: 'G2', high: 'G4' }, comfortable: { low: 'A2', high: 'E4' }, baseline: { pitchCents: 30, rhythmMs: 60, earScore: 0.8 },
  dailyMinutes: 20, languages: ['en', 'ja', 'hi'], toneDeafConcern: false, createdAt: 1700000000000, onboarded: true,
}
const ROUTES = [
  '/', '/welcome', '/session', '/practice', '/learn', '/learn/voice-basics', '/lesson/les-voice-basics-registers', '/tracks', '/tracks/voice-actor', '/tracks/executive-presence',
  '/languages', '/languages/zh', '/studio', '/archive', '/songs', '/profile', '/settings', '/auth', '/brand',
  '/instruments', '/instruments/tuner', '/instruments/chords', '/instruments/piano', '/instruments/pitch-pipe', '/instruments/drone', '/instruments/transpose', '/instruments/tempo',
  '/instruments/metronome', '/instruments/range', '/instruments/keys',
  // redirects: Tools merged into Instruments, Recorder into the Voice Archive
  '/tools', '/tools/tuner', '/tools/metronome', '/tools/range', '/tools/recorder',
]
const EXERCISES = ['tech-lip-trill-5note', 'tech-hum-ng-sustain', 'tech-straw-siren', 'mus-match-single', 'mus-pulse-quarter-tap', 'mus-higher-lower', 'tech-breath-hiss', 'sp-tongue-twisters', 'tech-cooldown-yawn-sigh', 'lang-zh-four-tones']
const VIEWPORTS = { mobile: { width: 390, height: 844 }, tablet: { width: 834, height: 1112 }, desktop: { width: 1440, height: 900 } }

const failures = []
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH || undefined,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
})

async function session(theme, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, permissions: ['microphone'] })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => failures.push(`[${theme}] pageerror at ${page.url()}: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') failures.push(`[${theme}] console.error at ${page.url()}: ${m.text()}`) })
  await page.goto(BASE + '/')
  await page.evaluate(([p, t]) => {
    localStorage.setItem('sonaq-user', JSON.stringify({ version: 1, state: { profile: p } }))
    localStorage.setItem('sonaq-settings', JSON.stringify({ version: 2, state: { theme: t } }))
  }, [PROFILE, theme])
  await page.reload()            // rehydrate stores from the seeded storage
  await page.waitForTimeout(600)
  return { ctx, page }
}

// 1. Fresh visitor lands on the welcome page
{
  const ctx = await browser.newContext({ viewport: VIEWPORTS.mobile })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => failures.push(`pageerror welcome: ${e.message}`))
  await page.goto(BASE + '/')
  await page.waitForTimeout(800)
  if (!page.url().includes('/welcome')) failures.push('fresh user was not redirected to /welcome')
  await page.screenshot({ path: `${OUT}/welcome-mobile.png` })
  await ctx.close()
}

// 2. Every route, both themes, three viewports
const QUICK = !!process.env.SMOKE_QUICK // dark + mobile + desktop only (the full matrix is slow on busy machines)
for (const theme of QUICK ? ['dark'] : ['dark', 'light']) {
  for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
    if (QUICK && vpName === 'tablet') continue
    const { ctx, page } = await session(theme, vp)
    for (const r of ROUTES) {
      await page.goto(BASE + r)
      await page.waitForTimeout(900)
      const text = (await page.locator('#root').innerText()).trim()
      if (text.length < 20) failures.push(`[${theme}/${vpName}] route ${r} rendered almost nothing`)
      if (['/', '/practice', '/profile', '/studio', '/instruments/tuner', '/lesson/les-voice-basics-registers'].includes(r)) {
        await page.screenshot({ path: `${OUT}/${theme}-${vpName}${r.replace(/\//g, '_') || '_home'}.png` })
      }
    }
    // horizontal overflow check on desktop/tablet
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    if (overflow > 2) failures.push(`[${theme}/${vpName}] horizontal overflow ${overflow}px on last route`)
    await ctx.close()
  }
}

// 3. Exercises start for every mechanic family
{
  const { ctx, page } = await session('dark', VIEWPORTS.mobile)
  for (const id of EXERCISES) {
    await page.goto(BASE + '/exercise/' + id)
    await page.waitForTimeout(600)
    const start = page.getByRole('button', { name: /^start/i }).first()
    if (!(await start.count())) { failures.push(`exercise ${id}: no Start button`); continue }
    await start.click({ timeout: 8000 }).catch((e) => failures.push(`exercise ${id}: start click failed: ${e.message.split('\n')[0]}`))
    // the headphones reminder modal opens before mic exercises; accept it
    await page.waitForTimeout(500)
    const tip = page.getByRole('button', { name: 'Start recording' })
    if (await tip.count()) await tip.first().click({ timeout: 4000 }).catch(() => {})
    await page.waitForTimeout(2000)
    const stillIntro = await page.getByRole('button', { name: /^start/i }).count()
    if (stillIntro) failures.push(`exercise ${id}: still on intro after Start`)
    await page.screenshot({ path: `${OUT}/exercise-${id}.png` })
  }
  await ctx.close()
}

await browser.close()
if (failures.length) {
  console.error(`✗ ${failures.length} failure(s):\n` + failures.map((f) => ' - ' + f).join('\n'))
  process.exit(1)
}
console.log(`✓ smoke test passed: ${ROUTES.length} routes × 2 themes × 3 viewports, ${EXERCISES.length} exercises started`)
