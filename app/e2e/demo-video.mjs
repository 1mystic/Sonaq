/* Sonaq showcase recorder: a product video (recorded scene by scene) plus a stills set.
   Run from the repo root or from app/:
     node app/e2e/demo-video.mjs                          record every scene into clips, then assemble the demo and teaser
     node app/e2e/demo-video.mjs --scenes stage,voicemap  re-record only these scenes (clip ids are in SCENES below)
     node app/e2e/demo-video.mjs --assemble [--clean]     stitch existing clips into the demo and teaser (--clean deletes clips)
     node app/e2e/demo-video.mjs --stills --scenes learnlive,stage,exercise,voicemap
                                                          re-take the stills those scenes own (1920x1080 jpgs in snapshots/)
     node app/e2e/demo-video.mjs --stills --scenes phone  the four phone stills
   Env: PW_CHROMIUM_PATH overrides the browser binary.

   Outputs (under snapshots/ at the repo root):
     video/sonaq-demo.mp4      full showcase, 1600x900, H.264 yuv420p crf 23, 30 fps, faststart, no audio
     video/sonaq-teaser.mp4    about 18 s cut of the best moments
     video/scenes.json         scene start and end times in seconds of the final cut
     video/clips/NN-id.mp4     one clip per scene (kept until --clean)
     NN-*.jpg                  1920x1080 stills (quality 88), captions hidden

   Design: every scene runs in its own fresh browser context (one browser at a time) on a throwaway profile that holds the
   seeded song, profile and Voice Map. Viewport and recordVideo size are both 1600x900, so there is no grey band; the zoom
   camera scales only #root and never goes below 1. The microphone is a stub (a sawtooth through a lowpass filter gliding
   through the demo melody slightly sharp), installed with addInitScript before the app asks for it. An on-page overlay draws
   captions, cursor, highlight ring and the title and end cards. The ring is placed only on an element that was found, scrolled
   into view and laid out; a missing target shows no ring and is logged. Every scene waits for real content plus the Reveal
   animations before it marks its start, and the clip is trimmed to that mark. No app source is changed.
   The dev server is started on port 5199 if it is not already running, and stopped at the end if this script started it. */
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, existsSync, readdirSync, rmSync, writeFileSync, renameSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const APP = resolve(HERE, '..')
const REPO = resolve(APP, '..')
const SNAP = join(REPO, 'snapshots')
const VIDEO_DIR = join(SNAP, 'video')
const CLIPS = join(VIDEO_DIR, 'clips')
const RAW = join(VIDEO_DIR, 'raw')
const PORT = 5199
const BASE = `http://localhost:${PORT}/#`
const FFMPEG = '/opt/homebrew/bin/ffmpeg'
const FFPROBE = '/opt/homebrew/bin/ffprobe'
// low-priority, two-thread ffmpeg so the Mac stays light while encoding
const ff = (args, opts = { stdio: 'inherit' }) => execFileSync('/usr/bin/nice', ['-n', '15', FFMPEG, '-threads', '2', '-loglevel', 'error', '-y', ...args], opts)
const probeDur = (f) => parseFloat(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim())
const ARGS = process.argv.slice(2)
const argVal = (k) => { const i = ARGS.indexOf(k); return i >= 0 ? ARGS[i + 1] : null }
const ONLY = (argVal('--scenes') || '').split(',').filter(Boolean)
const STILLS = ARGS.includes('--stills')
const ASSEMBLE = ARGS.includes('--assemble')
const CLEAN = ARGS.includes('--clean')
const VW = 1600, VH = 900

const CACHE = join(homedir(), 'Library/Caches/ms-playwright')
const EXE = process.env.PW_CHROMIUM_PATH || [
  join(CACHE, 'chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'),
  join(CACHE, 'chromium-1255/chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium'),
].find(existsSync)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PROFILE = { name: 'Aria', goals: ['sing'], trackId: 'pop', experience: 'some', voiceType: 'tenor', dailyMinutes: 20, languages: ['en'], toneDeafConcern: false, createdAt: 0, onboarded: true }

/* ---------- in-page overlay: captions, cursor, ring, title and end cards, zoom camera ---------- */
const OVERLAY = `(() => {
  if (window.top !== window || window.__dm) return;
  const css = \`
  html,body{background:#0b0c10}
  #dm-root{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483600;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
  #dm-ring{position:fixed;border:2px solid #D8AD8C;border-radius:16px;opacity:0;transition:left 650ms cubic-bezier(.22,1,.36,1),top 650ms cubic-bezier(.22,1,.36,1),width 650ms cubic-bezier(.22,1,.36,1),height 650ms cubic-bezier(.22,1,.36,1),opacity 350ms}
  #dm-ring.on{opacity:1;animation:dmglow 2.2s ease-in-out infinite}
  @keyframes dmglow{0%,100%{box-shadow:0 0 0 1px rgba(216,173,140,.35),0 0 16px 2px rgba(216,173,140,.35)}50%{box-shadow:0 0 0 1px rgba(216,173,140,.55),0 0 34px 8px rgba(216,173,140,.6)}}
  #dm-cur{position:fixed;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:#D8AD8C;box-shadow:0 0 0 4px rgba(255,255,255,.35),0 0 24px 6px rgba(216,173,140,.6);opacity:0;transition:left 600ms cubic-bezier(.22,1,.36,1),top 600ms cubic-bezier(.22,1,.36,1),opacity 300ms}
  #dm-cur.on{opacity:1}
  #dm-cur.click{animation:dmclick 420ms ease-out}
  @keyframes dmclick{0%{transform:scale(1)}40%{transform:scale(.55)}100%{transform:scale(2);opacity:0}}
  #dm-cap{position:fixed;left:50%;bottom:48px;transform:translate(-50%,26px);opacity:0;transition:opacity 600ms ease,transform 700ms cubic-bezier(.22,1,.36,1);padding:13px 28px 14px;border-radius:999px;background:rgba(18,16,15,.76);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.14);box-shadow:0 14px 40px rgba(0,0,0,.42);text-align:center;max-width:90vw}
  #dm-cap.on{opacity:1;transform:translate(-50%,0)}
  #dm-cap.top{bottom:auto;top:44px;transform:translate(-50%,-26px)}
  #dm-cap.top.on{transform:translate(-50%,0)}
  #dm-cap .t{color:#fff;font-size:23px;font-weight:600;letter-spacing:-.01em;line-height:1.2;white-space:nowrap}
  #dm-cap .s{color:#D8AD8C;font-size:14.5px;margin-top:5px;line-height:1.3;white-space:nowrap}
  #dm-cap .s:empty{display:none}
  #dm-card{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 8vw;background:radial-gradient(800px 560px at 50% 42%,rgba(216,173,140,.24),transparent 70%),#0b0a09;opacity:0;transition:opacity 800ms ease}
  #dm-card.on{opacity:1}
  #dm-card.now{transition:none}
  #dm-card .h{color:#fff;font-size:64px;font-weight:650;letter-spacing:-.02em;line-height:1.08}
  #dm-card .s{color:#D8AD8C;font-size:25px;margin-top:22px}
  #dm-card .m{color:#c9c4bf;font-size:18px;margin-top:14px}
  #dm-card .m:empty{display:none}\`;
  const mount = () => {
    const st = document.createElement('style'); st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
    const root = document.createElement('div'); root.id = 'dm-root';
    root.innerHTML = '<div id="dm-ring"></div><div id="dm-cur"></div><div id="dm-cap"><div class="t"></div><div class="s"></div></div><div id="dm-card"><div class="h"></div><div class="s"></div><div class="m"></div></div>';
    document.documentElement.appendChild(root);
    const t = window.__DM_TITLE;
    if (t) { const c = document.getElementById('dm-card'); c.classList.add('now'); c.querySelector('.h').textContent = t[0]; c.querySelector('.s').textContent = t[1]; c.querySelector('.m').textContent = t[2] || ''; c.classList.add('on'); }
  };
  // mount as soon as the document element exists, so the first painted frame already has the dark canvas and the title card
  if (document.documentElement) mount();
  else { const mo = new MutationObserver(() => { if (document.documentElement) { mo.disconnect(); mount(); } }); mo.observe(document, { childList: true }); }
  const $ = (id) => document.getElementById(id);
  window.__dm = {
    cap(t, s) { const c = $('dm-cap'); c.querySelector('.t').textContent = t || ''; c.querySelector('.s').textContent = s || ''; c.classList.add('on') },
    capTop(on) { $('dm-cap').classList.toggle('top', !!on) },
    capOff() { $('dm-cap').classList.remove('on') },
    ring(x, y, w, h) {
      const r = $('dm-ring');
      if (!r.classList.contains('on')) {
        // first appearance: jump to the target with no transition, so the ring never flies in from the corner
        const tr = r.style.transition; r.style.transition = 'none';
        r.style.left = (x - 9) + 'px'; r.style.top = (y - 9) + 'px'; r.style.width = (w + 18) + 'px'; r.style.height = (h + 18) + 'px';
        void r.offsetWidth; r.style.transition = tr; r.classList.add('on');
      } else { r.style.left = (x - 9) + 'px'; r.style.top = (y - 9) + 'px'; r.style.width = (w + 18) + 'px'; r.style.height = (h + 18) + 'px'; }
    },
    ringOff() { $('dm-ring').classList.remove('on') },
    cur(x, y) {
      const c = $('dm-cur');
      if (!c.classList.contains('on')) { const tr = c.style.transition; c.style.transition = 'none'; c.style.left = x + 'px'; c.style.top = y + 'px'; void c.offsetWidth; c.style.transition = tr; }
      else { c.style.left = x + 'px'; c.style.top = y + 'px'; }
      c.classList.add('on');
    },
    curOff() { $('dm-cur').classList.remove('on') },
    click() { const c = $('dm-cur'); c.classList.remove('click'); void c.offsetWidth; c.classList.add('click') },
    card(h, s, m) { const c = $('dm-card'); c.classList.remove('now'); c.querySelector('.h').textContent = h || ''; c.querySelector('.s').textContent = s || ''; c.querySelector('.m').textContent = m || ''; c.classList.add('on') },
    cardOff() { $('dm-card').classList.remove('now'); $('dm-card').classList.remove('on') },
    zoom(x, y, s, ms) {
      // the camera scales the app root only (never below 1); the overlay sits outside it, so it is never scaled
      const root = document.getElementById('root') || document.body
      if (s > 1 || !window.__dmOrigin) {
        const rc = root.getBoundingClientRect()
        window.__dmOrigin = { x: x - rc.left, y: y - rc.top }
      }
      const o = window.__dmOrigin
      root.style.transformOrigin = o.x + 'px ' + o.y + 'px'
      root.style.transition = 'transform ' + ms + 'ms cubic-bezier(.22,1,.36,1)'
      root.style.transform = 'scale(' + Math.max(1, s) + ')'
    },
  }
})()`

/* ---------- stub microphone: a voiced sawtooth gliding through the demo melody, slightly sharp ---------- */
// window.__demoHz holds one constant pitch (raga sing-along); window.__demoLead delays the melody (seconds of silence first)
const STUB = `(() => {
  const melody = [60, 62, 64, 65, 67, 65, 64, 62, 60, 62];
  navigator.mediaDevices.getUserMedia = async () => {
    const ac = new AudioContext();
    try { await ac.resume() } catch (e) {}
    const dest = ac.createMediaStreamDestination();
    const osc = ac.createOscillator(); osc.type = 'sawtooth';
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    const g = ac.createGain(); g.gain.value = 0.3;
    osc.connect(lp); lp.connect(g); g.connect(dest); osc.start();
    window.__demoAc = ac;
    if (window.__demoHz) { osc.frequency.value = window.__demoHz; return dest.stream; }
    const lead = window.__demoLead || 0;
    const t0 = ac.currentTime + 0.1 + lead;
    const hz = (m) => 440 * Math.pow(2, (m + 0.12 - 69) / 12);
    osc.frequency.value = hz(melody[0]);
    if (lead > 0) { g.gain.setValueAtTime(0, ac.currentTime); g.gain.setValueAtTime(0.3, t0 - 0.02); }
    for (let cyc = 0; cyc < 3; cyc++) melody.forEach((m, i) => {
      const f = hz(m), s = t0 + (cyc * 10 + i) * 2;
      // pitch moves smoothly: glide into each note, hold it, drift a touch sharp
      osc.frequency.linearRampToValueAtTime(f, s + 0.12);
      osc.frequency.linearRampToValueAtTime(f * 1.004, s + 1.85);
    });
    return dest.stream;
  };
})()`

/* ---------- seed: profile, demo song (20 s melody, WAV on device), Voice Map frames ---------- */
async function seed(page) {
  await page.evaluate(async ([profile]) => {
    localStorage.setItem('sonaq-user', JSON.stringify({ version: 1, state: { profile } }))
    localStorage.setItem('sonaq-settings', JSON.stringify({ version: 2, state: { theme: 'dark' } }))
  }, [PROFILE])
  await page.reload(); await sleep(700)
  await page.evaluate(async () => {
    const C = await import('/src/cover/index.ts'); const D = await import('/src/songs/db.ts'); const V = await import('/src/voicemap/capture.ts')
    const sr = 44100, n = sr * 20
    const buf = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr })
    const L = buf.getChannelData(0), R = buf.getChannelData(1)
    const notes = [60, 62, 64, 65, 67, 65, 64, 62, 60, 62]
    notes.forEach((m, k) => {
      const hz = 440 * Math.pow(2, (m - 69) / 12), s0 = k * 2 * sr, s1 = s0 + 2 * sr
      for (let i = s0; i < s1; i++) {
        const t = (i - s0) / sr, env = Math.min(1, (i - s0) / (0.04 * sr)) * Math.min(1, (s1 - i) / (0.08 * sr))
        const ph = 2 * Math.PI * hz * t
        const v = (0.22 * Math.sin(ph) + 0.07 * Math.sin(2 * ph) + 0.03 * Math.sin(3 * ph)) * env * 0.9
        L[i] += v; R[i] += v * 0.97
      }
    })
    const peaks = [], bins = 240, per = Math.floor(n / bins)
    for (let b = 0; b < bins; b++) { let mx = 0; for (let i = b * per; i < (b + 1) * per; i++) mx = Math.max(mx, Math.abs(L[i])); peaks.push(Math.min(1, +mx.toFixed(3))) }
    const track = []; for (let f = 0; f < 400; f++) track.push(notes[Math.floor((f / 20) / 2)])
    const lines = ['Morning light on the road', 'Every step is a note I know', 'Sing it slow and let it grow', 'Hold the high one, breathe it low', 'Carry the tune where I go', 'Morning road, sing it home']
    const song = {
      id: 'song-demo', title: 'Morning Road', artist: 'Sonaq demo', addedAt: Date.now(), durationSec: 20, bpm: 120, beatOffsetSec: 0, keyGuess: 'C major',
      sections: [{ id: 'verse', name: 'Verse', start: 0, end: 10 }, { id: 'chorus', name: 'Chorus', start: 10, end: 20 }],
      lyrics: lines.join('\n'), lyricsTimed: lines.map((text, i) => ({ t: +(i * 3.33).toFixed(2), e: +((i + 1) * 3.33 - 0.2).toFixed(2), text })),
      referenceContour: { source: 'hum', hz: 20, track, approximate: false }, transposeSemis: 0, practice: {}, peaks, mime: 'audio/wav', sizeBytes: 0,
    }
    const blob = C.encodeWav(buf); song.sizeBytes = blob.size
    await D.saveNewSong(song, blob)
    for (let i = 0; i < 2400; i++) {
      const m = 48 + Math.round(Math.abs(Math.sin(i / 37)) * 14 + (i % 9 === 0 ? 2 : 0))
      V.feedVoiceMap({ t: 1000 + i * 60, hz: 440 * Math.pow(2, (m - 69) / 12), clarity: 0.95, midi: m + 0.1, note: 'C4', cents: 10, rms: 0.12 })
    }
    V.flushVoiceMap()
  })
}

/* ---------- dev server ---------- */
async function devUp() { try { return (await fetch(`http://localhost:${PORT}/`)).ok } catch { return false } }

/* ---------- state and helpers ---------- */
let page = null
let mode = 'video'        // 'video' or 'stills'
let marks = null          // per-clip timing marks (wall clock, ms)
const ringLog = []
const withTimeout = (p, ms, label) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timed out: ${label}`)), ms))])
const dm = (fn, ...args) => withTimeout(page.evaluate(([f, a]) => (window.__dm ? window.__dm[f](...a) : null), [fn, args]), 6000, `overlay ${fn}`).catch(() => null)
const cap = (t, s = '') => dm('cap', t, s)
/** Marks the start of the clip: everything before it (loading, setup) is trimmed away. */
const begin = () => { if (marks) marks.begin = Date.now() }
/** Cut out a stretch of dead time (a long wait) from the final clip. */
const cutStart = () => { if (marks) marks.cutA = Date.now() }
const cutEnd = () => { if (marks && marks.cutA) { marks.cuts.push([marks.cutA, Date.now()]); marks.cutA = 0 } }
const go = async (route, ms = 300) => {
  await dm('ringOff'); await dm('curOff')
  // same-URL navigation keeps the old in-page state (a running take), so reload instead
  if (page.url() === BASE + route) await withTimeout(page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }), 35000, `reload ${route}`)
  else await withTimeout(page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 }), 35000, `goto ${route}`)
  await sleep(ms)
}
const visible = async (loc, ms = 3000) => { try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true } catch { return false } }
/** Wait for a real content element, then let the Reveal animations (about 700 ms) settle. Throws if it never shows. */
async function ready(loc, settle = 1000) {
  await loc.first().waitFor({ state: 'visible', timeout: 20000 })
  await sleep(settle)
}
/** Rect of a found, scrolled-into-view, laid-out element. Returns null (and logs) if it cannot be found. */
async function box(loc, desc) {
  const el = loc.first()
  try { await el.waitFor({ state: 'visible', timeout: 6000 }) } catch { ringLog.push({ desc, hit: false }); console.log(`  ring MISS: ${desc}`); return null }
  await el.scrollIntoViewIfNeeded().catch(() => {})
  // read the rect only once it stops moving (layout, scroll and Reveal have settled)
  let prev = null, b = null
  for (let i = 0; i < 12; i++) {
    b = await el.boundingBox().catch(() => null)
    if (b && prev && Math.abs(b.x - prev.x) < 0.5 && Math.abs(b.y - prev.y) < 0.5 && Math.abs(b.width - prev.width) < 0.5 && Math.abs(b.height - prev.height) < 0.5) break
    prev = b; await sleep(120)
  }
  const ok = !!b && b.width > 4 && b.height > 4 && b.x >= -1 && b.y >= -1 && b.x < VW + 1 && b.y < 2000
  ringLog.push({ desc, hit: ok, rect: ok ? [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] : null })
  console.log(ok ? `  ring ok: ${desc} @ ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}` : `  ring MISS: ${desc}`)
  return ok ? b : null
}
async function point(loc, hold = 0) {
  const b = await box(loc, String(loc))
  if (!b) return null
  await dm('ring', b.x, b.y, b.width, b.height)
  await dm('cur', b.x + b.width / 2, b.y + b.height / 2)
  if (hold) await sleep(hold)
  return b
}
/** Point, click, then clear the ring and cursor at once (the clicked element usually changes or disappears). */
async function click(loc, hold = 800) {
  await point(loc, hold)
  await dm('click')
  await loc.first().click({ timeout: 8000 })
  await sleep(250)
  await dm('ringOff'); await dm('curOff')
  await sleep(150)
}
async function zoomOn(loc, s = 1.28, hold = 2200) {
  const b = await box(loc, 'zoom ' + String(loc))
  if (!b) { await sleep(hold); return }
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2
  await dm('zoom', cx, cy, s, 900); await sleep(1000)
  await point(loc)
  await sleep(hold)
  await dm('ringOff'); await dm('zoom', cx, cy, 1, 900); await sleep(1000)
}
async function startRecording() {
  const tip = page.getByRole('button', { name: 'Start recording' })
  if (await visible(tip, 4000)) await click(tip, 600)
}
async function still(name) {
  if (mode !== 'stills') return
  await dm('ringOff'); await dm('curOff')
  await sleep(300)
  await page.screenshot({ path: join(SNAP, `${name}.jpg`), type: 'jpeg', quality: 88 })
  console.log(`  still ${name}.jpg`)
}
/** True while a voice trace is drawn: the pitch lanes lose the "Sing to see your pitch" state once frames arrive. */
async function voiceLive(ms = 15000) {
  // the app's own mic callback is not reachable from here, so watch the canvases: a drawn voice line colours pixels in the lane
  const end = Date.now() + ms
  while (Date.now() < end) {
    const n = await page.evaluate(() => {
      let best = 0
      for (const cv of document.querySelectorAll('canvas')) {
        if (cv.width < 200 || cv.height < 80) continue
        const ctx = cv.getContext('2d'); if (!ctx) continue
        const w = cv.width, h = cv.height, d = ctx.getImageData(0, 0, w, h).data
        let c = 0
        for (let y = 0; y < h; y += 2) for (let x = Math.floor(w * 0.35); x < w; x += 2) {
          const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]
          // saturated apricot or green stroke
          if (d[i + 3] > 200 && ((r > 200 && g > 140 && g < 200 && b < 160 && r - b > 70) || (g > 170 && r < 150 && b < 170 && g - r > 60))) c++
        }
        best = Math.max(best, c)
      }
      return best
    }).catch(() => 0)
    if (n > 40) return true
    await sleep(300)
  }
  return false
}

const stepTab = (re) => page.getByRole('button', { name: re }).first()

/* ---------- scenes ---------- */
async function sceneTitle() {
  await go('/welcome', 300)
  await ready(page.locator('h1'), 800)
  begin()
  await sleep(3600)
  await dm('cardOff'); await sleep(900)
}

async function sceneLanding() {
  await go('/welcome', 300)
  await ready(page.locator('h1'), 1000)
  begin()
  await cap('Free, with no paywall', 'Runs in the browser and as an Android app. Your audio never leaves the device.')
  await still('01-landing-hero')
  await sleep(5000)
}

async function sceneHome() {
  await go('/', 300)
  await ready(page.getByText('Start session'), 1100)
  begin()
  await cap("Today's plan adapts to how you sing", 'Warm-up, technique, musicianship and track blocks, sized to your minutes a day')
  await point(page.getByText('Start session').first(), 2000)
  await still('02-home-daily-plan')
  await sleep(3200)
}

async function sceneSongs() {
  await go('/songs', 300)
  await ready(page.getByText('Morning Road'), 1000)
  begin()
  await cap('Import songs that stay on your device', 'Sonaq estimates tempo, key and sections. Audio is stored in IndexedDB, not uploaded')
  await point(page.getByText('Morning Road').first(), 0)
  await still('03-song-library')
  await sleep(4800)
}

async function sceneSongPage() {
  await go('/songs/song-demo', 300)
  await ready(page.getByRole('button', { name: 'Record a cover' }), 1100)
  begin()
  await cap('Song page: waveform, sections and a Cover Studio banner', 'Record a cover from the banner or from Learn this song')
  await point(page.getByRole('button', { name: 'Record a cover' }), 1200)
  await still('04-song-page-cover-banner')
  await sleep(4200)
}

async function sceneLearnSteps() {
  await go('/songs/song-demo/learn', 300)
  await ready(stepTab(/^Listen/), 1100)
  begin()
  await cap('Learn this song in six steps', 'Listen, Slow, Echo, Sing, Full and Cover turn a song into a practice path')
  await point(stepTab(/^Listen/), 1100)
  await point(stepTab(/^Slow/), 900)
  await point(stepTab(/^Echo/), 900)
  await still('05-learn-six-steps')
  await sleep(2800)
  await dm('ringOff')
}

async function sceneLearnLive() {
  // keep the focus view closed here: this scene is the inline Learn pitch trace. The Full step runs the whole 20 s song.
  await page.addInitScript(() => { try { localStorage.setItem('sonaq-stage-auto', '0') } catch {} })
  await page.addInitScript(() => { window.__demoLead = 2.6 })
  await go('/songs/song-demo/learn', 300)
  await ready(stepTab(/^Sing\s*Step 4/), 1100)
  await click(stepTab(/^Full\s*Step 5/), 200)
  await sleep(700)
  await click(page.getByRole('button', { name: /^Sing the whole song/ }).first(), 200)
  await startRecording()
  // really running: voice line drawn, karaoke advancing, before any caption
  if (!(await voiceLive(25000))) throw new Error('voice line never appeared in the Learn trace')
  // keep the whole lane above the caption
  await page.evaluate(() => {
    const cv = [...document.querySelectorAll('canvas')].filter((c) => c.width > 300 && c.height > 150).pop()
    if (cv) { const r = cv.getBoundingClientRect(); if (r.bottom > 770) window.scrollBy(0, r.bottom - 770) }
  })
  await sleep(700)
  begin()
  await cap('Live pitch trace, on your device', 'The target melody and your voice share one piano-key ruler')
  await sleep(2800)
  await still('06-live-pitch-trace')
  await sleep(7400)
  const stop = page.getByRole('button', { name: 'Stop', exact: true })
  if (await visible(stop, 1500)) await stop.first().click().catch(() => {})
}

async function sceneStage() {
  await page.addInitScript(() => { window.__demoLead = 2.6 })
  await go('/songs/song-demo/learn', 300)
  await ready(stepTab(/^Sing\s*Step 4/), 1100)
  await click(stepTab(/^Full\s*Step 5/), 200)
  await sleep(500)
  await click(page.getByRole('button', { name: 'Enter focus view' }).first(), 200)
  await sleep(1000)
  const dlg = page.getByRole('dialog', { name: /Focus view/ })
  await ready(dlg.getByRole('button', { name: 'Close focus view' }), 600)
  const startBtn = dlg.getByRole('button', { name: /^(Start singing|Sing the whole song)/ }).first()
  await click(startBtn, 300)
  await startRecording()
  if (!(await voiceLive(25000))) throw new Error('voice line never appeared in the focus view')
  await sleep(900)
  begin()
  await dm('capTop', true)
  await cap('Focus view: lyric, target and pitch on one screen', 'Timed lyrics sweep as you sing, with the pitch lane and a live tuning meter underneath')
  await sleep(3500)
  await still('07-stage-focus-view')
  await sleep(8800)
  const stop = dlg.getByRole('button', { name: 'Stop', exact: true })
  if (await visible(stop, 1000)) await stop.first().click().catch(() => {})
  await sleep(300)
}

async function sceneCover() {
  await page.addInitScript(() => { window.__demoLead = 1.5 })
  await page.addInitScript(() => { try { localStorage.setItem('sonaq-stage-auto', '0') } catch {} })
  await go('/songs/song-demo/learn', 300)
  await ready(stepTab(/^Cover\s*Step 6/), 1100)
  begin()
  await cap('Cover Studio: sing over the track, tuned on your device', 'Pitch correction runs in a browser worker. No cloud voice service, no upload')
  await click(stepTab(/^Cover\s*Step 6/), 600)
  await click(page.getByRole('button', { name: 'Record my cover' }).first(), 600)
  await startRecording()
  await sleep(1500)
  await cap('Record a take over the backing', 'The take is tuned to the song on this device once you finish')
  await voiceLive(12000)
  await sleep(3000)
  await still('08-cover-recording')
  // the take runs the full 20 s plus tuning; cut that wait out of the clip
  cutStart()
  const open = page.getByRole('button', { name: 'Open Cover Studio' })
  await page.getByText(/Tuned in your own voice|Open Cover Studio/).first().waitFor({ state: 'visible', timeout: 90000 })
  await sleep(800)
  if (await visible(open, 1500)) await open.first().click().catch(() => {})
  await sleep(1800)
  cutEnd()
  await cap('Auto-sync, then a before and after pitch curve', 'Cross-correlation finds the offset, and the curve shows each note pulled toward the song')
  const auto = page.getByText(/Auto-sync found/)
  if (await visible(auto, 2500)) await point(auto.first(), 2200)
  else await sleep(2200)
  await dm('ringOff')
  await still('09-cover-studio-sync')
  await cap('Original take vs tuned take, Natural vs Hard tune', 'Flip between them: Natural for a gentle result, Hard tune for a deliberate effect')
  const orig = page.getByRole('button', { name: 'Original take', exact: true })
  if (await visible(orig, 2500)) await click(orig.first(), 500)
  await sleep(900)
  const tuned = page.getByRole('button', { name: 'Tuned', exact: true })
  if (await visible(tuned, 1500)) await click(tuned.first(), 500)
  const hard = page.getByRole('button', { name: 'Hard tune', exact: true })
  if (await visible(hard, 2000)) await click(hard.first(), 500)
  await sleep(1200)
  await still('10-cover-compare-tune')
  const natural = page.getByRole('button', { name: 'Natural', exact: true })
  if (await visible(natural, 2000)) await click(natural.first(), 500)
  await sleep(1000)
  await cap('Choir of You: three harmony parts from one voice', 'Built from your own pitch-corrected take and panned left and right')
  const choir = page.getByRole('button', { name: 'Choir of You', exact: true })
  if (await visible(choir, 2500)) await click(choir.first(), 600)
  await sleep(1000)
  await still('11-choir-of-you')
  await sleep(1800)
  await cap('Song bleed removal, then MP3 or WAV export', 'An adaptive canceller removes backing the mic heard; export is encoded on this device')
  const exp = page.getByRole('button', { name: 'Export MP3' })
  if (await visible(exp, 2500)) await point(exp, 3000)
  else await sleep(3000)
  await dm('ringOff')
  // share card (about 6 s of the clip)
  await cap('Share card: a vertical clip made on your device', '1080 by 1920, built from your own take, ready for Reels, Shorts and TikTok')
  marks && (marks.share = Date.now())
  const share = page.getByRole('button', { name: 'Share card' })
  if (await visible(share, 2500)) await click(share.first(), 600)
  await sleep(2200)
  await still('12-share-card')
  await sleep(1800)
  await page.keyboard.press('Escape')
  await sleep(300)
}

async function sceneLyrics() {
  await go('/songs/song-demo/lyrics', 300)
  await ready(page.getByRole('button', { name: /Auto-time from melody/ }), 1100)
  begin()
  await cap('Lyrics Studio: time lines from the melody, or tap along', 'The same timing drives the karaoke view in the focus screen')
  await click(page.getByRole('button', { name: /Auto-time from melody/ }).first(), 900)
  await still('13-lyrics-studio')
  await sleep(2600)
  await point(page.getByRole('button', { name: 'Start tapping' }), 2000)
  await dm('ringOff')
}

async function sceneVoiceMap() {
  await page.addInitScript(() => { window.__demoLead = 0 })
  await go('/voice-map', 300)
  await ready(page.getByRole('button', { name: /^Live$/ }), 1300)
  begin()
  await cap('Voice Map: your range, growing with practice', 'Built from confident pitch readings in your own sessions, not from one test')
  await sleep(1600)
  await click(page.getByRole('button', { name: /^Live$/ }).first(), 600)
  await startRecording()
  await sleep(1600) // the live dot needs a moment of voiced input
  await cap('Live: the dot follows your voice on the map', 'Pitch and loudness, plotted over the heat map of everything you have sung')
  await sleep(2600)
  await still('14-voice-map')
  await still('15-voice-map-live')
  await sleep(1800)
  const stop = page.getByRole('button', { name: 'Stop live' })
  if (await visible(stop, 800)) await stop.first().click().catch(() => {})
}

async function sceneExercise() {
  await page.addInitScript(() => { window.__demoLead = 1.2 })
  await go('/exercise/tech-hum-ng-sustain', 300)
  const start = page.getByRole('button', { name: /^Start/ }).first()
  await ready(start, 1100)
  begin()
  await cap('Warm-up: a gentle hum on one note', 'The trace follows the target, and a stability reading comes after each run')
  await click(start, 900)
  await startRecording()
  await voiceLive(15000)
  await sleep(1800)
  await still('16-exercise-hum-trace')
  await sleep(3400)
}

async function sceneIndianHub() {
  await go('/instruments', 300)
  const h = page.getByRole('heading', { name: 'Classical Indian' })
  await ready(h, 1100)
  begin()
  await cap('Classical Indian: tabla, raga explorer, harmonium and more', 'Each tool is tuned to your Sa, on the same pitch engine as the tuner and drone')
  await point(h, 4000)
  await dm('ringOff')
  await sleep(500)
}

async function sceneTabla() {
  await go('/instruments/tabla', 300)
  const startB = page.getByRole('button', { name: 'Start', exact: true }).first()
  await ready(startB, 1200)
  begin()
  await cap('Tabla tala player: Teentaal, Ektaal, Jhaptaal and more', 'The wheel shows the cycle: X is sam, the first beat. 0 is khali, the open wave')
  await click(startB, 700)
  await sleep(1800)
  await still('21-tabla-tala-wheel')
  await zoomOn(page.getByRole('img', { name: /Tala wheel/ }).first(), 1.25, 2600)
  const stop = page.getByRole('button', { name: 'Stop', exact: true }).first()
  if (await visible(stop, 1000)) await stop.click().catch(() => {})
  await sleep(300)
}

async function sceneRaga() {
  await go('/instruments/raga', 300)
  const play = page.getByRole('button', { name: 'Play Aroha (ascent)' }).first()
  await ready(play, 1200)
  begin()
  await cap('Raga explorer: 20 ragas, hear them, then sing along', 'Yaman: the aroha climbs the swaras, lit one by one as they play')
  await click(play, 800)
  await sleep(2400)
  await still('22-raga-explorer-yaman')
  const stop = page.getByRole('button', { name: /^Stop/ }).filter({ visible: true }).first()
  if (await visible(stop, 1000)) await stop.click().catch(() => {})
  await sleep(300)
  // sing along: a held voice at 196 Hz (Pa in Yaman, Sa is C)
  await cap('Sing along: the app reads your note as Pa, in Yaman', 'A held 196 Hz voice is mapped to its swara and checked against the raga')
  await page.evaluate(() => { window.__demoHz = 196 })
  await click(page.getByRole('button', { name: 'Sing along', exact: true }).first(), 700)
  await startRecording()
  await sleep(3800)
  const stopSing = page.getByRole('button', { name: 'Stop', exact: true }).first()
  if (await visible(stopSing, 1000)) await stopSing.click().catch(() => {})
  await page.evaluate(() => { window.__demoHz = null })
  await sleep(300)
}

async function sceneHomeNowPlaying() {
  await go('/', 300)
  const np = page.getByText('Paste a YouTube or YouTube Music link').first()
  await ready(np, 1100)
  begin()
  await cap('Now Playing: stream a link, nothing downloaded', 'Paste a YouTube Music link. The official player plays it, with no sign-in and no downloads')
  await point(np, 5200)
  await dm('ringOff')
}

async function sceneEnd() {
  await go('/', 300)
  await ready(page.getByText('Start session'), 800)
  begin()
  await dm('card', 'Free. Private. On your device.', 'sonaq-e3c8d.web.app', 'Sonaq: train the voice that moves you')
  await sleep(5500)
}

async function scenePractice() {
  await go('/practice', 300)
  const search = page.getByLabel('Search exercises').or(page.getByPlaceholder('Search exercises')).first()
  await ready(search, 1100)
  begin()
  await cap('167 exercises, each with its own visual player', 'Search or filter by skill. Every run is scored and fed back into your daily plan')
  await click(search, 500)
  await page.keyboard.type('hum', { delay: 160 })
  await sleep(1200)
  await still('15-practice-hum-search')
  await sleep(3000)
}

async function sceneTuner() {
  await page.addInitScript(() => { window.__demoLead = 0 })
  await go('/instruments/tuner', 300)
  const listen = page.getByRole('button', { name: 'LISTEN' })
  await ready(listen, 1100)
  begin()
  await cap('Tuner on the same pitch engine as the drone and metronome', 'Sing a note and read the cents needle. Chords, tempo and the drone share this engine')
  await click(listen.first(), 700)
  await sleep(3800)
  await still('17-tuner')
  await sleep(1500)
}

async function scenePhone() {
  await go('/', 1400)
  await still('23-phone-home')
  await go('/songs/song-demo/learn', 1400)
  await still('24-phone-learn')
  await go('/voice-map', 1400)
  await still('25-phone-voice-map')
  await go('/practice', 1400)
  await still('26-phone-practice')
}

/* [id, scene fn, extra init script]. Order is the order of the final cut. */
const SCENES = [
  ['title', sceneTitle], ['landing', sceneLanding], ['home', sceneHome], ['songs', sceneSongs], ['songpage', sceneSongPage],
  ['learnsteps', sceneLearnSteps], ['learnlive', sceneLearnLive], ['stage', sceneStage], ['cover', sceneCover],
  ['lyrics', sceneLyrics], ['voicemap', sceneVoiceMap], ['exercise', sceneExercise], ['practice', scenePractice], ['tuner', sceneTuner],
  ['hub', sceneIndianHub], ['tabla', sceneTabla], ['raga', sceneRaga], ['homenp', sceneHomeNowPlaying], ['end', sceneEnd],
  ['phone', scenePhone],
]
const clipName = (i, id) => `${String(i + 1).padStart(2, '0')}-${id}.mp4`

/* ---------- recording one scene into a clip ---------- */
async function recordClip(userDir, idx, id, fn) {
  const rawDir = join(RAW, id)
  rmSync(rawDir, { recursive: true, force: true })
  const ctx = await chromium.launchPersistentContext(userDir, {
    executablePath: EXE, headless: true, colorScheme: 'dark', viewport: { width: VW, height: VH }, deviceScaleFactor: 1,
    args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'],
    recordVideo: { dir: rawDir, size: { width: VW, height: VH } },
  })
  if (id === 'title') await ctx.addInitScript(() => { window.__DM_TITLE = ['Sonaq', 'Train the voice that moves you', 'A free vocal coach that runs on your device'] })
  await ctx.addInitScript(OVERLAY)
  await ctx.addInitScript(STUB)
  page = ctx.pages()[0] ?? await ctx.newPage()
  marks = { begin: 0, cuts: [], cutA: 0 }
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  console.log(`[${clipName(idx, id)}]`)
  let failed = null
  try { await withTimeout(fn(), 170000, id) } catch (e) {
    failed = e.message.split('\n').slice(0, 3).join(' | ').slice(0, 400)
    console.log(`  ! ${id} failed: ${failed}`)
    await page.screenshot({ path: join(tmpdir(), `sonaq-demo-fail-${id}.png`) }).catch(() => {})
  }
  await dm('capOff'); await sleep(300)
  const tEnd = Date.now()
  const video = page.video()
  await ctx.close()
  const raw = video ? await video.path() : readdirSync(rawDir).map((f) => join(rawDir, f)).find((f) => f.endsWith('.webm'))
  if (errs.length) console.log(`  page errors: ${errs.length} (first: ${errs[0]})`)
  if (failed || !marks.begin) throw new Error(`scene ${id} did not complete`)
  // wall clock to video time: the webm ends when the context closes, so measure back from its duration
  const D = probeDur(raw)
  // calibrated: the webm runs about 0.9 s past the last page change (close lag), so subtract that and drop the frozen tail
  const vt = (ms) => Math.max(0, D - (tEnd - ms) / 1000 - 0.9)
  const t0 = vt(marks.begin), t1 = D - 0.85
  const segs = []
  let cur = t0
  for (const [a, b] of marks.cuts) { segs.push([cur, vt(a)]); cur = vt(b) }
  segs.push([cur, t1])
  mkdirSync(CLIPS, { recursive: true })
  const out = join(CLIPS, clipName(idx, id))
  const fc = segs.map(([a, b], i) => `[0:v]trim=start=${a.toFixed(3)}:end=${b.toFixed(3)},setpts=PTS-STARTPTS[v${i}]`).join(';') + `;${segs.map((_, i) => `[v${i}]`).join('')}concat=n=${segs.length}:v=1:a=0,fps=30,format=yuv420p[v]`
  ff(['-i', raw, '-filter_complex', fc, '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-an', '-movflags', '+faststart', out])
  rmSync(rawDir, { recursive: true, force: true })
  console.log(`  clip ${clipName(idx, id)} ${probeDur(out).toFixed(1)} s`)
}

/* ---------- assemble: clips into the demo and teaser ---------- */
function assemble() {
  const items = SCENES.map(([id], i) => ({ id, file: join(CLIPS, clipName(i, id)) })).filter((x) => x.id !== 'phone' && existsSync(x.file))
  if (!items.length) throw new Error('no clips to assemble')
  let t = 0
  const scenes = items.map((x) => { x.dur = probeDur(x.file); const r = { name: x.id, start: +t.toFixed(2), end: +(t + x.dur).toFixed(2) }; x.start = t; t += x.dur; return r })
  const list = join(CLIPS, 'list.txt')
  writeFileSync(list, items.map((x) => `file '${x.file}'`).join('\n'))
  const tmpOut = join(VIDEO_DIR, 'sonaq-demo.new.mp4')
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', tmpOut])
  renameSync(tmpOut, join(VIDEO_DIR, 'sonaq-demo.mp4'))
  writeFileSync(join(VIDEO_DIR, 'scenes.json'), JSON.stringify(scenes, null, 2))
  console.log(`demo ${t.toFixed(1)} s`)
  // teaser: title, live Learn trace, live Stage, voice map, tabla, raga, end
  const pick = (id, from, len) => { const x = items.find((i) => i.id === id); return x ? { file: x.file, ss: from, t: Math.min(len, x.dur - from) } : null }
  const segs = [pick('title', 0.4, 2.0), pick('learnlive', 1.5, 3.0), pick('stage', 1.0, 5.5), pick('voicemap', 3.0, 2.5), pick('tabla', 1.5, 2.5), pick('raga', 5.0, 2.5), pick('end', 0.3, 1.8)].filter(Boolean)
  const parts = segs.map((s, i) => {
    const p = join(CLIPS, `tz${i}.mp4`)
    ff(['-ss', s.ss.toFixed(2), '-t', s.t.toFixed(2), '-i', s.file, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', '30', '-an', p])
    return p
  })
  const tl = join(CLIPS, 'tz.txt')
  writeFileSync(tl, parts.map((p) => `file '${p}'`).join('\n'))
  ff(['-f', 'concat', '-safe', '0', '-i', tl, '-c', 'copy', '-movflags', '+faststart', join(VIDEO_DIR, 'sonaq-teaser.mp4')])
  for (const p of parts) rmSync(p, { force: true })
  rmSync(tl, { force: true }); rmSync(list, { force: true })
  if (CLEAN) { rmSync(CLIPS, { recursive: true, force: true }); rmSync(RAW, { recursive: true, force: true }) }
}

/* ---------- run ---------- */
let devProc = null
async function main() {
  mkdirSync(VIDEO_DIR, { recursive: true }); mkdirSync(SNAP, { recursive: true })
  if (ASSEMBLE) { assemble(); return }
  if (!(await devUp())) {
    devProc = spawn(join(APP, 'node_modules/.bin/vite'), ['--port', String(PORT), '--strictPort'], { cwd: APP, stdio: 'ignore' })
    for (let i = 0; i < 80 && !(await devUp()); i++) await sleep(500)
    if (!(await devUp())) throw new Error(`dev server did not start on ${PORT}`)
  }
  const userDir = mkdtempSync(join(tmpdir(), 'sonaq-demo-'))
  const base = { executablePath: EXE, headless: true, colorScheme: 'dark', viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] }
  try {
    // 1. seed the profile, song and Voice Map into a throwaway profile (one browser, closed before the next opens)
    const seedCtx = await chromium.launchPersistentContext(userDir, base)
    const sp = seedCtx.pages()[0] ?? await seedCtx.newPage()
    await sp.goto(BASE + '/welcome'); await sleep(800)
    await seed(sp)
    await seedCtx.close()
    console.log('seeded profile, song-demo and Voice Map')
    const want = (id) => !ONLY.length || ONLY.includes(id)

    if (STILLS) {
      mode = 'stills'
      for (const [i, [id, fn]] of SCENES.entries()) {
        if (!ONLY.includes(id)) continue
        const phone = id === 'phone'
        const ctx = await chromium.launchPersistentContext(userDir, { ...base, viewport: phone ? { width: 390, height: 844 } : base.viewport })
        await ctx.addInitScript(STUB)
        page = ctx.pages()[0] ?? await ctx.newPage()
        console.log(`[stills ${id}]`)
        try { await withTimeout(fn(), 170000, id) } catch (e) { console.log(`  ! ${id}: ${e.message.slice(0, 300)}`) }
        await ctx.close(); void i
      }
    } else {
      mode = 'video'
      for (const [i, [id, fn]] of SCENES.entries()) {
        if (id === 'phone' || !want(id)) continue
        await recordClip(userDir, i, id, fn)
      }
      console.log(`ring targets: ${ringLog.filter((r) => r.hit).length} hit, ${ringLog.filter((r) => !r.hit).length} missed`)
      if (!ONLY.length) assemble()
    }
  } finally {
    rmSync(userDir, { recursive: true, force: true })
  }
}

try {
  await main()
} finally {
  if (devProc) devProc.kill()
}
process.exit(0)
