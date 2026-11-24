import { useEffect, useRef, useState } from 'react'
import { Accessibility, AudioWaveform, Mic, Play, RotateCcw, Square, Volume2 } from 'lucide-react'
import { Button, SegmentedControl, ToggleSwitch, useToast, cn } from '@/ui'
import { useSettings, applyAppearance } from '@/store'
import { createMetronome, getAudioContext, measureNoiseFloor, openMic, resumeAudio, rmsOf, setMasterVolume, setRmsGate } from '@/audio'
import { Group, Row } from './parts'

const slider = 'h-11 w-full accent-[var(--color-flare)]'

function Meter({ level, gate }: { level: number; gate: number }) {
  const pct = (v: number) => `${Math.min(100, Math.sqrt(v) * 180)}%`
  return (
    <div role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, Math.sqrt(level) * 180))}
      className="relative h-3 w-full overflow-hidden rounded-full bg-ink-700">
      <div className={cn('h-full rounded-full transition-[width] duration-75', level >= gate ? 'bg-ok' : 'bg-fg-3')} style={{ width: pct(level) }} />
      <span className="absolute inset-y-0 w-0.5 bg-fg" style={{ left: pct(gate) }} aria-hidden />
    </div>
  )
}

export function AudioSection() {
  const s = useSettings()
  const { toast } = useToast()
  const [calibrating, setCalibrating] = useState(false)
  const [testing, setTesting] = useState(false)
  const [level, setLevel] = useState(0)
  const stopTest = useRef<(() => void) | null>(null)

  const [tap, setTap] = useState<{ running: boolean; taps: number; result: number | null }>({ running: false, taps: 0, result: null })
  const beats = useRef<number[]>([])
  const taps = useRef<number[]>([])
  const metro = useRef<ReturnType<typeof createMetronome> | null>(null)

  useEffect(() => () => { stopTest.current?.(); metro.current?.stop() }, [])

  const safe = async (fn: () => Promise<void> | void, fail: string) => {
    try { await fn() } catch { toast(fail, 'warn') }
  }

  const calibrate = () => safe(async () => {
    setCalibrating(true)
    try {
      const v = await measureNoiseFloor(2000)
      setRmsGate(v); s.set({ rmsGate: v }); toast('Noise gate calibrated', 'ok')
    } finally { setCalibrating(false) }
  }, 'Could not access the microphone. Check permissions.')

  const toggleTest = () => safe(async () => {
    if (testing) { stopTest.current?.(); return }
    const stream = await openMic()
    await resumeAudio()
    const ctx = getAudioContext()
    const src = ctx.createMediaStreamSource(stream)
    const an = ctx.createAnalyser(); an.fftSize = 1024
    src.connect(an)
    const buf = new Float32Array(an.fftSize)
    let raf = 0
    const loop = () => { an.getFloatTimeDomainData(buf); setLevel(rmsOf(buf)); raf = requestAnimationFrame(loop) }
    loop()
    setTesting(true)
    stopTest.current = () => { cancelAnimationFrame(raf); src.disconnect(); stream.getTracks().forEach((t) => t.stop()); setTesting(false); setLevel(0); stopTest.current = null }
  }, 'Could not access the microphone. Check permissions.')

  const previewMetro = () => safe(async () => {
    await resumeAudio()
    const m = createMetronome(); m.start(120, 4, undefined, { volume: 0.8 })
    setTimeout(() => m.stop(), 2100)
  }, 'Audio is not available here')

  const startTapTest = () => safe(async () => {
    await resumeAudio()
    beats.current = []; taps.current = []
    setTap({ running: true, taps: 0, result: null })
    const m = createMetronome(); metro.current = m
    m.start(100, 8, (_b, _t, perf) => {
      beats.current.push(perf)
      if (beats.current.length === 8) setTimeout(() => { m.stop(); finishTap() }, 700)
    })
  }, 'Audio is not available here')

  const onTap = () => {
    if (!tap.running) return
    taps.current.push(performance.now())
    setTap((t) => ({ ...t, taps: taps.current.length }))
  }
  const finishTap = () => {
    const diffs: number[] = []
    for (const t of taps.current) {
      const nearest = beats.current.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a), beats.current[0] ?? t)
      if (Math.abs(t - nearest) < 300) diffs.push(t - nearest)
    }
    const usable = diffs.slice(diffs.length > 4 ? 2 : 0)
    if (!usable.length) { setTap({ running: false, taps: taps.current.length, result: null }); toast('No taps detected. Try again.', 'warn'); return }
    const mean = Math.max(-150, Math.min(150, Math.round(usable.reduce((a, b) => a + b, 0) / usable.length)))
    s.set({ latencyOffsetMs: mean })
    setTap({ running: false, taps: taps.current.length, result: mean })
    toast(`Latency offset set to ${mean} ms`, 'ok')
  }

  return (
    <Group id="audio" title="Audio and microphone" icon={<Volume2 />}>
      <Row label="Master volume" desc="Playback level for notes, drones and clicks" stack>
        <div className="flex w-full items-center gap-3">
          <input type="range" min={0} max={1} step={0.05} value={s.masterVolume} aria-label="Master volume" className={slider}
            onChange={(e) => { const v = Number(e.target.value); s.set({ masterVolume: v }); try { setMasterVolume(v) } catch { /* no audio */ } }} />
          <span className="w-12 text-right font-mono text-meta tabular-nums text-fg-2">{Math.round(s.masterVolume * 100)}%</span>
        </div>
      </Row>
      <Row label="Metronome sound" desc="The click used in rhythm work" stack>
        <SegmentedControl className="w-full sm:max-w-xs" aria-label="Metronome sound" value={s.metronomeSound} onChange={(v) => s.set({ metronomeSound: v })}
          options={[{ value: 'click', label: 'Click' }, { value: 'wood', label: 'Wood' }, { value: 'beep', label: 'Beep' }]} />
        <Button size="sm" variant="surface" icon={<Play />} onClick={previewMetro}>Preview</Button>
      </Row>
      <Row label="Microphone noise gate" desc="Ignore background noise below this level. Stay quiet during calibration." stack>
        <div className="flex w-full flex-wrap items-center gap-3">
          <Button size="sm" variant="surface" icon={<Mic />} loading={calibrating} onClick={calibrate}>{calibrating ? 'Listening' : 'Calibrate (stay quiet 2 s)'}</Button>
          <span className="font-mono text-meta tabular-nums text-fg-2">Gate {s.rmsGate.toFixed(3)}</span>
          <Button size="sm" variant="ghost" icon={<RotateCcw />} onClick={() => { setRmsGate(0.01); s.set({ rmsGate: 0.01 }) }}>Default</Button>
        </div>
      </Row>
      <Row label="Test microphone" desc="Speak or hum. The bar should move past the white marker (your gate)." stack>
        <div className="flex w-full items-center gap-3">
          <Button size="sm" variant="surface" icon={testing ? <Square /> : <AudioWaveform />} onClick={toggleTest}>{testing ? 'Stop' : 'Start test'}</Button>
          <div className="flex-1"><Meter level={level} gate={s.rmsGate} /></div>
        </div>
      </Row>
      <Row label="Latency offset" desc="Shifts tap timing to match your device. Negative means earlier." stack>
        <div className="flex w-full items-center gap-3">
          <input type="range" min={-150} max={150} step={5} value={s.latencyOffsetMs} aria-label="Latency offset in milliseconds" className={slider}
            onChange={(e) => s.set({ latencyOffsetMs: Number(e.target.value) })} />
          <span className="w-16 text-right font-mono text-meta tabular-nums">{s.latencyOffsetMs} ms</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="surface" disabled={tap.running} onClick={startTapTest}>Tap-along test</Button>
          <Button size="sm" variant="accent" disabled={!tap.running} onPointerDown={onTap} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onTap() } }} aria-label="Tap with the beat">
            {tap.running ? `Tap with the beat (${tap.taps}/8)` : 'Tap here'}
          </Button>
          {tap.result !== null && <span className="text-meta text-fg-2">Measured {tap.result} ms</span>}
          <Button size="sm" variant="ghost" icon={<RotateCcw />} onClick={() => s.set({ latencyOffsetMs: 0 })}>Reset</Button>
        </div>
      </Row>
      <Row label="Haptics" desc="Vibration feedback on supported devices">
        <ToggleSwitch checked={s.haptics} onChange={(v) => s.set({ haptics: v })} label="Haptics" />
      </Row>
    </Group>
  )
}

export function AccessibilitySection() {
  const s = useSettings()
  return (
    <Group id="accessibility" title="Accessibility" icon={<Accessibility />}>
      <Row label="High contrast" desc="Stronger text and borders">
        <ToggleSwitch checked={s.highContrast} onChange={(v) => { s.set({ highContrast: v }); queueMicrotask(applyAppearance) }} label="High contrast" />
      </Row>
      <Row label="Colour-blind friendly feedback" desc="Pitch feedback uses shapes plus blue and orange instead of green and red">
        <ToggleSwitch checked={s.cbSafe} onChange={(v) => s.set({ cbSafe: v })} label="Colour-blind friendly feedback" />
      </Row>
      <Row label="Captions and labels on audio prompts" desc="Show text for every sound the app plays">
        <ToggleSwitch checked={s.captions} onChange={(v) => s.set({ captions: v })} label="Captions and labels on audio prompts" />
      </Row>
    </Group>
  )
}
