import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Instruments from '@/screens/Instruments'

const KeysRouter = lazy(() => import('@/screens/keys/KeysRouter'))
const TunerTool = lazy(() => import('./tools/TunerTool'))
const ChordsTool = lazy(() => import('./tools/ChordsTool'))
const PianoTool = lazy(() => import('./tools/PianoTool'))
const PitchPipeTool = lazy(() => import('./tools/PitchPipeTool'))
const DroneTool = lazy(() => import('./tools/DroneTool'))
const TransposeTool = lazy(() => import('./tools/TransposeTool'))
const MetronomeTool = lazy(() => import('./tools/MetronomeTool'))
const RangeTool = lazy(() => import('./tools/RangeTool'))
const TempoTool = lazy(() => import('./tools/TempoTool'))
const TablaTool = lazy(() => import('./tools/TablaTool'))
const HarmoniumTool = lazy(() => import('./tools/HarmoniumTool'))
const ShrutiBoxTool = lazy(() => import('./tools/ShrutiBoxTool'))
const SwarmandalTool = lazy(() => import('./tools/SwarmandalTool'))
const RagaTool = lazy(() => import('./tools/RagaTool'))

export default function InstrumentsRouter() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route index element={<Instruments />} />
        <Route path="keys/*" element={<KeysRouter />} />
        <Route path="tuner" element={<TunerTool />} />
        <Route path="chords" element={<ChordsTool />} />
        <Route path="piano" element={<PianoTool />} />
        <Route path="pitch-pipe" element={<PitchPipeTool />} />
        <Route path="drone" element={<DroneTool />} />
        <Route path="transpose" element={<TransposeTool />} />
        <Route path="metronome" element={<MetronomeTool />} />
        <Route path="range" element={<RangeTool />} />
        <Route path="tempo" element={<TempoTool />} />
        <Route path="tabla" element={<TablaTool />} />
        <Route path="harmonium" element={<HarmoniumTool />} />
        <Route path="shruti-box" element={<ShrutiBoxTool />} />
        <Route path="swarmandal" element={<SwarmandalTool />} />
        <Route path="raga" element={<RagaTool />} />
        <Route path="*" element={<Navigate to="/instruments" replace />} />
      </Routes>
    </Suspense>
  )
}
