/* Indian classical audit. Runs inside the page (dev server) via dynamic import, like audit.browser*.mjs.
   Every check compares a MEASURED value (an offline render analysed with a Hann-windowed DFT scan, or a
   live audio capture) against an independent expected value written out here, not read from the code under test. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const R = []
const rec = (id, name, value, tol, pass, note) => R.push({ id, name, value: typeof value === 'number' ? Number(value.toFixed(3)) : value, tol, pass: !!pass, note })
const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)
const centsOf = (hz, ref) => 1200 * Math.log2(hz / ref)

// ---- independent expected values ----
const JUST = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8]
const EQ = (i) => Math.pow(2, i / 12)
const NAMES = ['Sa', 'Re(k)', 'Re', 'Ga(k)', 'Ga', 'Ma', 'Ma(t)', 'Pa', 'Dha(k)', 'Dha', 'Ni(k)', 'Ni']
const SA_FROM_MIDI = (m, a4 = 440) => a4 * Math.pow(2, (m - 69) / 12)

async function render(sr, dur, build) {
  const ctx = new OfflineAudioContext(1, Math.floor(sr * dur), sr)
  await build(ctx, ctx.destination)
  const buf = await ctx.startRendering()
  return buf.getChannelData(0)
}

/** Frequency of the strongest spectral peak within +-span cents of f0 (Hann window, coarse then fine DFT scan). */
function peakNear(x, sr, f0, from, to, span = 60) {
  const i0 = Math.floor(from * sr), i1 = Math.min(x.length, Math.floor(to * sr))
  const N = i1 - i0
  const w = new Float32Array(N)
  for (let i = 0; i < N; i++) w[i] = x[i0 + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)))
  const mag = (f) => {
    const th = (2 * Math.PI * f) / sr
    const cr = Math.cos(th), ci = Math.sin(th)
    let re = 1, im = 0, sr_ = 0, si = 0
    for (let i = 0; i < N; i++) { sr_ += w[i] * re; si += w[i] * im; const nr = re * cr - im * ci; im = re * ci + im * cr; re = nr }
    return sr_ * sr_ + si * si
  }
  let best = -Infinity, bc = 0
  for (let c = -span; c <= span; c += 2) { const m = mag(f0 * Math.pow(2, c / 1200)); if (m > best) { best = m; bc = c } }
  let fc = bc, fb = best
  for (let c = bc - 2; c <= bc + 2; c += 0.1) { const m = mag(f0 * Math.pow(2, c / 1200)); if (m > fb) { fb = m; fc = c } }
  return f0 * Math.pow(2, fc / 1200)
}

/** Records `node` on the audio thread (AudioWorklet). Returns samples with `frame0`. */
const workletReady = new WeakSet()
async function capture(ctx, node, sec, after) {
  if (!workletReady.has(ctx)) {
    const code = `class Rec extends AudioWorkletProcessor {
      constructor() { super(); this.buf = []; this.on = true; this.port.onmessage = () => { this.on = false; this.port.postMessage(this.buf) } }
      process(inputs) { if (this.on && inputs[0][0]) this.buf.push([currentFrame, inputs[0][0].slice()]); return this.on }
    }; registerProcessor('audit-rec-indian', Rec)`
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    workletReady.add(ctx)
  }
  const w = new AudioWorkletNode(ctx, 'audit-rec-indian', { numberOfInputs: 1, numberOfOutputs: 0 })
  node.connect(w)
  after?.()
  const chunks = new Promise((res) => { w.port.onmessage = (e) => res(e.data) })
  await sleep(sec * 1000)
  w.port.postMessage('stop')
  const list = await chunks
  node.disconnect(w)
  const frame0 = list.length ? list[0][0] : 0
  const last = list.length ? list[list.length - 1] : [0, new Float32Array(0)]
  const out = new Float32Array(last[0] + last[1].length - frame0)
  for (const [f, d] of list) out.set(d, f - frame0)
  out.frame0 = frame0
  return out
}

export async function run() {
  R.length = 0
  const T = await import('/src/audio/indian/theory.ts')
  const RG = await import('/src/audio/indian/ragas.ts')
  const TL = await import('/src/audio/indian/talas.ts')
  const SY = await import('/src/audio/indian/synth.ts')
  const SC = await import('/src/audio/indian/scheduler.ts')
  const TP = await import('/src/screens/instruments/tanpura.ts')
  const AU = await import('/src/audio/index.ts')

  /* ---------- 1. swara frequencies vs theory ---------- */
  for (const mode of ['just', 'equal']) {
    for (const saMidi of [48, 53, 59]) {
      const sa = SA_FROM_MIDI(saMidi)
      let worst = 0
      for (let i = 0; i < 12; i++) {
        for (const oct of [-1, 0, 1]) {
          const want = sa * (mode === 'just' ? JUST[i] : EQ(i)) * Math.pow(2, oct)
          worst = Math.max(worst, Math.abs(centsOf(T.swaraHz(sa, i + 12 * oct, mode), want)))
        }
      }
      rec('theory', `${mode} swara Hz, Sa=MIDI ${saMidi}, 12 swaras x 3 octaves`, `max ${worst.toExponential(2)} c`, '< 0.5 c', worst < 0.5)
    }
  }
  {
    const a4 = 432
    const sa = T.saHzFromMidi(48, a4)
    rec('theory', 'Sa follows the A4 reference (432 Hz): C3', `${sa.toFixed(4)} Hz`, `${SA_FROM_MIDI(48, 432).toFixed(4)} +-0.001`, Math.abs(sa - SA_FROM_MIDI(48, 432)) < 0.001)
  }
  {
    const ratios = T.SHRUTI_RATIOS
    const asc = ratios.every((r, i) => i === 0 || r > ratios[i - 1])
    rec('theory', '22 shrutis ascending within one octave', `${ratios.length} ratios`, '22, ascending, 1 <= r < 2', ratios.length === 22 && asc && ratios[0] === 1 && ratios[21] < 2)
    const sw = T.SWARA_SHRUTI_INDEX.map((i, s) => Math.abs(centsOf(ratios[i], JUST[s])))
    rec('theory', 'each swara sits on its shruti (just ratio)', `max ${Math.max(...sw).toFixed(2)} c`, '< 25 c (syntonic comma 21.5)', Math.max(...sw) < 25)
  }

  /* ---------- 2. sargam naming of frequencies ---------- */
  {
    let bad = 0, total = 0, worstCents = 0
    for (const mode of ['just', 'equal']) {
      for (const saMidi of [48, 50, 55]) {
        const sa = SA_FROM_MIDI(saMidi)
        for (let i = 0; i < 12; i++) {
          for (const oct of [-1, 0, 1]) {
            for (const off of [-12, 0, 9]) {
              const hz = sa * (mode === 'just' ? JUST[i] : EQ(i)) * Math.pow(2, oct) * Math.pow(2, off / 1200)
              const m = T.nameFromFreq(hz, sa, mode)
              total++
              worstCents = Math.max(worstCents, Math.abs(m.cents - off))
              if (m.name !== NAMES[i] || m.octave !== oct || Math.abs(m.cents - off) > 0.01) bad++
            }
          }
        }
      }
    }
    rec('naming', `nameFromFreq name, octave and cents (${total} cases)`, `${bad} wrong, cents err ${worstCents.toExponential(1)}`, '0 wrong', bad === 0)
    const sa = SA_FROM_MIDI(50) // D3
    const ex = [[sa * 1.5, 'Pa'], [sa * 2 ** (4 / 12) * 1.0, 'Ga'], [sa * 0.75, 'Pa'], [293.6648 * 2 ** (1 / 12), 'Re(k)']]
    rec('naming', 'Sa=D3: 1.5*Sa is Pa, E3-ish is Re, D#3 is Re(k)', ex.map(([h]) => T.nameFromFreq(h, sa, 'equal').name).join(' '), 'Pa Ga Pa Re(k)', ex.map(([h]) => T.nameFromFreq(h, sa, 'equal').name).join(' ') === 'Pa Ga Pa Re(k)')
  }

  /* ---------- 3. ragas ---------- */
  {
    const ragas = RG.RAGAS
    rec('ragas', 'raga count (>= 16; 14 Hindustani + 6 Carnatic named)', `${ragas.length}`, '>= 20', ragas.length >= 20)
    const want = ['Yaman', 'Bhairav', 'Bhupali', 'Bilawal', 'Kafi', 'Khamaj', 'Bhimpalasi', 'Bageshree', 'Durga', 'Malkauns', 'Todi', 'Marwa', 'Des', 'Darbari Kanada', 'Mayamalavagowla', 'Shankarabharanam', 'Kalyani', 'Mohanam', 'Hindolam', 'Hamsadhwani']
    const missing = want.filter((n) => !ragas.some((r) => r.name === n))
    rec('ragas', 'all requested ragas present', missing.length ? missing.join(',') : 'all 20', 'none missing', missing.length === 0)
    let off = []
    for (const r of ragas) {
      const set = new Set(r.swaras)
      const used = [...r.aroha, ...r.avaroha, ...r.pakad.flat()].map((s) => ((s % 12) + 12) % 12)
      if (!used.every((s) => set.has(s))) off.push(r.name)
    }
    rec('ragas', 'aroha, avaroha and pakad use only declared swaras', off.length ? off.join(',') : `${ragas.length}/${ragas.length}`, 'none outside', off.length === 0)
    // aroha ascends, avaroha descends, aroha/avaroha reach Sa, vadi/samvadi are in the raga
    const shape = ragas.filter((r) => {
      const up = r.aroha.every((s, i) => i === 0 || s > r.aroha[i - 1])
      // Des and Darbari Kanada have a genuine vakra (zig-zag) descent: they must still fall overall
      const vakra = ['des', 'darbari'].includes(r.id)
      const dn = vakra ? r.avaroha[0] > r.avaroha[r.avaroha.length - 1] : r.avaroha.every((s, i) => i === 0 || s < r.avaroha[i - 1])
      return !(up && dn)
    }).map((r) => r.name)
    rec('ragas', 'aroha ascends, avaroha descends (vakra Des and Darbari fall overall)', shape.length ? shape.join(',') : 'all', 'none violating', shape.length === 0)
    const bad = ragas.filter((r) => {
      const idx = (n) => NAMES.indexOf(n)
      return idx(r.vadi) < 0 || idx(r.samvadi) < 0 || !r.swaras.includes(idx(r.vadi)) || !r.swaras.includes(idx(r.samvadi))
    }).map((r) => r.name)
    rec('ragas', 'vadi and samvadi are valid swaras of their raga', bad.length ? bad.join(',') : 'all', 'none invalid', bad.length === 0)
    // known scales, written out here from the textbooks
    const SCALES = { yaman: [0, 2, 4, 6, 7, 9, 11], bhairav: [0, 1, 4, 5, 7, 8, 11], bhupali: [0, 2, 4, 7, 9], bilawal: [0, 2, 4, 5, 7, 9, 11], kafi: [0, 2, 3, 5, 7, 9, 10], malkauns: [0, 3, 5, 8, 10], todi: [0, 1, 3, 6, 7, 8, 11], marwa: [0, 1, 4, 6, 9, 11], mayamalavagowla: [0, 1, 4, 5, 7, 8, 11], kalyani: [0, 2, 4, 6, 7, 9, 11], mohanam: [0, 2, 4, 7, 9], hindolam: [0, 3, 5, 8, 10], hamsadhwani: [0, 2, 4, 7, 11], shankarabharanam: [0, 2, 4, 5, 7, 9, 11], darbari: [0, 2, 3, 5, 7, 8, 10], durga: [0, 2, 5, 7, 9] }
    const wrong = Object.entries(SCALES).filter(([id, sc]) => RG.getRaga(id).swaras.join() !== sc.join()).map(([id]) => id)
    rec('ragas', 'swara sets of 16 ragas match the textbook scales', wrong.length ? wrong.join(',') : '16/16', 'all equal', wrong.length === 0)
    const times = ragas.filter((r) => !RG.TIMES.some((t) => t.id === r.time)).length
    rec('ragas', 'every raga has a valid time of day, mood, pakad', `${times} invalid`, '0', times === 0 && ragas.every((r) => r.mood && r.pakad.length))
  }

  /* ---------- 4. talas ---------- */
  {
    const EXP = {
      teentaal: { m: 16, v: [4, 4, 4, 4], khali: [9], tali: [5, 13] },
      ektaal: { m: 12, v: [2, 2, 2, 2, 2, 2], khali: [3, 7], tali: [5, 9, 11] },
      jhaptaal: { m: 10, v: [2, 3, 2, 3], khali: [6], tali: [3, 8] },
      rupak: { m: 7, v: [3, 2, 2], khali: [1], tali: [4, 6] },
      keherwa: { m: 8, v: [4, 4], khali: [5], tali: [] },
      dadra: { m: 6, v: [3, 3], khali: [4], tali: [] },
      adi: { m: 8, v: [4, 2, 2], khali: [], tali: [5, 7] },
    }
    for (const [id, e] of Object.entries(EXP)) {
      const t = TL.getTala(id)
      const sum = t.vibhags.reduce((a, b) => a + b, 0)
      const ok = t.matras === e.m && t.theka.length === e.m && sum === e.m && t.vibhags.join() === e.v.join() && t.sam === 1 && t.khali.join() === e.khali.join() && t.tali.join() === e.tali.join()
      rec('tala', `${id}: ${e.m} matras, vibhags ${e.v.join('+')}, sam 1, khali [${e.khali}]`, `${t.matras}/${t.theka.length}/${sum}`, 'exact', ok)
    }
    const marks = (id) => Array.from({ length: TL.getTala(id).matras }, (_, i) => TL.matraMark(TL.getTala(id), i + 1) ?? '.').join(' ')
    rec('tala', 'teentaal markers X . . . 2 . . . 0 . . . 3 . . .', marks('teentaal'), 'X 2 0 3 at 1/5/9/13', marks('teentaal') === 'X . . . 2 . . . 0 . . . 3 . . .')
    rec('tala', 'ektaal markers X 0 2 0 3 4', marks('ektaal'), 'at 1/3/5/7/9/11', marks('ektaal') === 'X . 0 . 2 . 0 . 3 . 4 .')
    const tt = TL.getTala('teentaal').theka.join(' ')
    rec('tala', 'teentaal theka is Dha Dhin Dhin Dha x2, Dha Tin Tin Ta, Ta Dhin Dhin Dha', tt, 'exact', tt === 'Dha Dhin Dhin Dha Dha Dhin Dhin Dha Dha Tin Tin Ta Ta Dhin Dhin Dha')
    rec('tala', 'laya names at 40, 120, 300', [40, 120, 300].map(TL.layaName).join(','), 'Vilambit,Madhya,Drut', [40, 120, 300].map(TL.layaName).join() === 'Vilambit,Madhya,Drut')
  }

  /* ---------- 5. tala scheduler timing (live audio capture) ---------- */
  {
    const ctx = AU.getAudioContext()
    await ctx.resume()
    AU.stopAll()
    const sr = ctx.sampleRate
    const click = (_b, when) => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.frequency.value = 2000
      g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(0.5, when + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.02)
      o.connect(g).connect(AU.getMasterGain()); o.start(when); o.stop(when + 0.03)
    }
    for (const [tempo, mult, secs] of [[90, 1, 7], [240, 1, 5], [120, 4, 4]]) {
      const emitted = [], idxs = []
      const sch = SC.createTalaScheduler({ tala: TL.getTala('teentaal'), tempo, mult, saHz: 130, volume: 1 }, (i, t) => { idxs.push(i); emitted.push(t) }, { now: () => ctx.currentTime, play: (b, w, d, m, a) => click(b, w) })
      const x = await capture(ctx, AU.getMasterGain(), secs, () => sch.start())
      sch.stop()
      const period = 60 / (tempo * mult)
      const on = []
      const refr = Math.floor(sr * period * 0.5)
      let last = -refr
      for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > 0.04 && i - last >= refr) { on.push(i / sr); last = i }
      const ioi = on.slice(1).map((t, i) => t - on[i])
      const errs = ioi.map((d) => Math.abs(d - period) * 1000)
      rec('tala', `scheduler ${tempo}/min x${mult} (${(period * 1000).toFixed(0)} ms matra): audible IOI error, ${on.length} strokes`, `mean ${mean(errs).toFixed(3)} ms, max ${Math.max(...errs).toFixed(3)} ms`, 'mean < 2 ms', on.length >= 6 && mean(errs) < 2)
      const eIoi = emitted.slice(1).map((t, i) => Math.abs(t - emitted[i] - period) * 1000)
      rec('tala', `scheduler ${tempo}/min x${mult}: emitted times on the grid`, `max ${Math.max(...eIoi).toFixed(4)} ms`, '< 0.1 ms', eIoi.length >= 4 && Math.max(...eIoi) < 0.1)
      const want = Array.from({ length: Math.min(idxs.length, 18) }, (_, i) => i % 16).join()
      rec('tala', `scheduler ${tempo}/min x${mult}: matra counter cycles 0..15`, idxs.slice(0, 18).join(','), 'wraps at 16', idxs.slice(0, 18).join() === want)
    }
    // stop() silences strokes already queued
    const sch = SC.createTalaScheduler({ tala: TL.getTala('keherwa'), tempo: 240, mult: 1, saHz: 130, volume: 1 })
    sch.start()
    await sleep(400)
    const x = await capture(ctx, AU.getMasterGain(), 0.5, () => sch.stop())
    let pk = 0
    for (let i = Math.floor(ctx.sampleRate * 0.15); i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    rec('tala', 'no tabla sound 150 ms after stop()', `peak ${pk.toFixed(4)}`, '< 0.01', pk < 0.01)
  }

  /* ---------- 6. tabla: dayan tuned to Sa, distinct timbres ---------- */
  {
    for (const sr of [44100, 48000]) {
      for (const saMidi of [48, 54, 59]) {
        const sa = SA_FROM_MIDI(saMidi)
        for (const bol of ['tin', 'na']) {
          const x = await render(sr, 1.2, (c, d) => SY.playBol(c, d, bol, 0.02, 0.5, { saHz: sa, gain: 0.8 }))
          const f = peakNear(x, sr, sa, 0.12, bol === 'na' ? 0.5 : 1.0)
          const c = centsOf(f, sa)
          rec('tabla', `dayan '${bol}' fundamental at ${sr} Hz render, Sa=${sa.toFixed(1)} Hz`, `${f.toFixed(2)} Hz, ${c.toFixed(2)} c`, '+-10 c', Math.abs(c) <= 10)
        }
      }
    }
    // bayan sits well below the dayan and glides downward
    const sa = SA_FROM_MIDI(50)
    const xg = await render(44100, 0.9, (c, d) => SY.playBol(c, d, 'ge', 0.02, 0.5, { saHz: sa, gain: 0.8 }))
    const early = peakNear(xg, 44100, sa * 0.75 * 1.2, 0.03, 0.09, 400)
    const late = peakNear(xg, 44100, sa * 0.75, 0.25, 0.6, 200)
    rec('tabla', "bayan 'ge' glides downward to its bass note", `${early.toFixed(1)} Hz -> ${late.toFixed(1)} Hz`, 'early > late, late < Sa', early > late && late < sa)
    // distinct timbres: spectral centroid, decay time, low-band share
    const feat = {}
    for (const bol of ['dha', 'dhin', 'na', 'tin', 'ta', 'ge', 'ke', 'tirakita']) {
      const sr = 44100
      const x = await render(sr, 1.6, (c, d) => SY.playBol(c, d, bol, 0.02, 0.5, { saHz: sa, gain: 0.8 }))
      const N = 8192, i0 = Math.floor(0.025 * sr)
      let cs = 0, ws = 0, low = 0, tot = 0
      for (let k = 1; k < 400; k++) {
        const f = (k * sr) / N
        let re = 0, im = 0
        for (let i = 0; i < N; i += 2) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N); const v = x[i0 + i] * w; re += v * Math.cos((2 * Math.PI * f * i) / sr); im += v * Math.sin((2 * Math.PI * f * i) / sr) }
        const m = re * re + im * im
        cs += m * f; ws += m; tot += m; if (f < sa * 0.95) low += m
      }
      const win = 0.01 * sr
      let peak = 0; const env = []
      for (let i = 0; i + win < x.length; i += win) { let s = 0; for (let k = 0; k < win; k++) s += x[i + k] ** 2; env.push(Math.sqrt(s / win)); peak = Math.max(peak, env[env.length - 1]) }
      const t20 = env.findIndex((e, i) => i > env.indexOf(peak) && e < peak * 0.1) * 0.01
      feat[bol] = { centroid: Math.log2(cs / ws / sa), decay: Math.log2(Math.max(0.02, t20) / 0.1), low: low / tot }
    }
    const names = Object.keys(feat)
    let minD = Infinity, pair = ''
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      const a = feat[names[i]], b = feat[names[j]]
      const d = Math.hypot((a.centroid - b.centroid) * 0.8, (a.decay - b.decay) * 0.35, (a.low - b.low) * 2)
      if (d < minD) { minD = d; pair = `${names[i]}/${names[j]}` }
    }
    rec('tabla', '8 bols (dha dhin na tin ta ge ke tirakita) have distinct timbres', `closest pair ${pair}, distance ${minD.toFixed(3)}`, 'distance > 0.12', minD > 0.12, names.map((n) => `${n}:c${feat[n].centroid.toFixed(2)},d${feat[n].decay.toFixed(2)},l${feat[n].low.toFixed(2)}`).join(' '))
  }

  /* ---------- 7. harmonium pitch ---------- */
  {
    let worst = 0, worstWhere = ''
    for (const mode of ['just', 'equal']) {
      for (const [saMidi, a4] of [[48, 440], [55, 432]]) {
        const sa = T.saHzFromMidi(saMidi, a4)
        for (let i = 0; i < 12; i++) {
          const want = sa * (mode === 'just' ? JUST[i] : EQ(i)) * 2
          const x = await render(44100, 1.5, (c, d) => { const h = SY.harmoniumNote(c, d, T.swaraHz(sa, i + 12, mode), 0); h.stop(1.2) })
          const f = peakNear(x, 44100, want, 0.3, 1.1, 40)
          const e = Math.abs(centsOf(f, want))
          if (e > worst) { worst = e; worstWhere = `${mode} ${NAMES[i]} Sa=${saMidi}` }
        }
      }
    }
    rec('harmonium', 'rendered reed pitch, 12 swaras x just/equal x 2 Sa/A4 settings (48 notes)', `max ${worst.toFixed(2)} c (${worstWhere})`, '< 2 c', worst < 2)
  }

  /* ---------- 8. Karplus-Strong across 3 octaves ---------- */
  {
    let worst = 0, where = ''
    for (const sr of [44100, 48000]) {
      for (const f0 of [110, 130.81, 164.81, 220, 261.63, 329.63, 440, 587.33, 880]) {
        const x = await render(sr, 1.6, (c, d) => { SY.playPluck(c, d, f0, 0, { gain: 0.5, dur: 1.5 }) })
        const f = peakNear(x, sr, f0, 0.1, 1.2, 80)
        const e = Math.abs(centsOf(f, f0))
        if (e > worst) { worst = e; where = `${f0} Hz @${sr}` }
      }
    }
    rec('string', 'Karplus-Strong pluck pitch, 110 to 880 Hz (3 octaves), 2 sample rates', `max ${worst.toFixed(2)} c (${where})`, '< 5 c', worst < 5)
    const x = await render(48000, 1.2, (c, d) => { SY.playPluck(c, d, 220, 0, { gain: 0.5, dur: 1.1 }) })
    let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    rec('string', 'pluck is audible and finite', `peak ${pk.toFixed(3)}`, '0.05 .. 1', pk > 0.05 && pk <= 1 && x.every(Number.isFinite))
  }

  /* ---------- 9. shruti box ---------- */
  {
    const sa = SA_FROM_MIDI(48)
    const meas = async (mode, intonation, hzWant, span = 50) => {
      const x = await render(44100, 3.2, (c, d) => { SY.startShrutiBox(c, d, { saHz: sa, mode, intonation, volume: 0.8, blend: 0.6, when: 0 }) })
      return peakNear(x, 44100, hzWant, 1.2, 3.0, span)
    }
    const fSa = await meas('sapa', 'just', sa)
    const fPa = await meas('sapa', 'just', sa * 1.5)
    const iv = centsOf(fPa, fSa)
    rec('shruti', 'Sa-Pa box, just: Pa over Sa', `${iv.toFixed(2)} c`, '701.955 +-1.5 c (3/2)', Math.abs(iv - 701.955) < 1.5)
    const fSaE = await meas('sapa', 'equal', sa)
    const fPaE = await meas('sapa', 'equal', sa * EQ(7), 30)
    const ivE = centsOf(fPaE, fSaE)
    rec('shruti', 'Sa-Pa box, equal: Pa over Sa', `${ivE.toFixed(2)} c`, '700 +-1.5 c', Math.abs(ivE - 700) < 1.5)
    const fMa = await meas('sama', 'just', sa * 4 / 3)
    rec('shruti', 'Sa-Ma box, just: Ma over Sa', `${centsOf(fMa, sa).toFixed(2)} c`, '498.045 +-1.5 c (4/3)', Math.abs(centsOf(fMa, sa) - 498.045) < 1.5)
    const fNi = await meas('sani', 'just', sa * 15 / 16)
    rec('shruti', 'Sa-Ni box, just: lower Ni under Sa', `${centsOf(fNi, sa).toFixed(2)} c`, '-111.731 +-1.5 c (15/16)', Math.abs(centsOf(fNi, sa) + 111.731) < 1.5)
    const fLow = await meas('sa', 'just', sa / 2)
    rec('shruti', 'Sa-only box carries the lower Sa an octave down', `${centsOf(fLow, sa).toFixed(2)} c`, '-1200 +-1.5 c', Math.abs(centsOf(fLow, sa) + 1200) < 1.5)
    const xs = await render(44100, 2.5, (c, d) => { SY.startShrutiBox(c, d, { saHz: sa, mode: 'sapa', when: 0, volume: 1 }) })
    let pk = 0; for (let i = Math.floor(44100 * 1.5); i < xs.length; i++) pk = Math.max(pk, Math.abs(xs[i]))
    rec('shruti', 'drone level is safe (no clipping at full volume)', `peak ${pk.toFixed(3)}`, '0.02 .. 0.95', pk > 0.02 && pk < 0.95)
  }

  /* ---------- 10. tanpura ---------- */
  {
    const sa = SA_FROM_MIDI(50)
    let worst = 0, where = ''
    for (const pattern of ['pa', 'ma', 'ni']) {
      for (const inton of ['just', 'equal']) {
        const ratios = TP.tanpuraRatios(pattern, inton)
        const first = { pa: [3 / 4, EQ(7) / 2], ma: [2 / 3, EQ(5) / 2], ni: [15 / 16, EQ(11) / 2] }[pattern][inton === 'just' ? 0 : 1]
        const want = [first, 1, 1, 0.5]
        rec('tanpura', `${pattern} ${inton}: string ratios [${ratios.map((r) => r.toFixed(4))}]`, ratios.map((r) => r.toFixed(5)).join(' '), 'exact', ratios.every((r, i) => Math.abs(r - want[i]) < 1e-9))
        for (const [k, r] of ratios.entries()) {
          if (k === 2) continue
          const f0 = sa * r
          const x = await render(44100, 2.4, (c, d) => TP.pluck(f0, 0.02, 0.22, d, c))
          const f = peakNear(x, 44100, f0, 0.4, 2.0, 50)
          const e = Math.abs(centsOf(f, f0))
          if (e > worst) { worst = e; where = `${pattern} ${inton} string ${k + 1}` }
        }
      }
    }
    rec('tanpura', 'rendered plucked-string pitch, 3 patterns x just/equal x 3 distinct strings', `max ${worst.toFixed(2)} c (${where})`, '< 2 c', worst < 2)
    const pa = TP.tanpuraRatios('pa', 'just')
    rec('tanpura', 'default Pa string is 3:2 above the lowest Sa string (just)', `${(pa[0] / pa[3]).toFixed(6)} = ${centsOf(pa[0], pa[3]).toFixed(3)} c`, '1.5 (701.955 c)', Math.abs(pa[0] / pa[3] - 1.5) < 1e-12)
    rec('tanpura', 'string order Pa, Sa, Sa, low Sa (lower Sa = 1/2)', pa.map((r) => r.toFixed(4)).join(' '), '0.75 1 1 0.5', pa.join() === '0.75,1,1,0.5')
  }
  return R
}
