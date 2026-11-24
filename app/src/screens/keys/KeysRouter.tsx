import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './Home'
import LessonPage from './LessonPage'
import { SongList, SongPlayer } from './Songs'
import { Chords, Practice, Reading, Scales } from './Explorers'

/** Keys course: mounted at /instruments/keys/*. */
export default function KeysRouter() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="lesson/:id" element={<LessonPage />} />
      <Route path="songs" element={<SongList />} />
      <Route path="songs/:id" element={<SongPlayer />} />
      <Route path="chords" element={<Chords />} />
      <Route path="scales" element={<Scales />} />
      <Route path="practice" element={<Practice />} />
      <Route path="reading" element={<Reading />} />
      <Route path="*" element={<Navigate to="/instruments/keys" replace />} />
    </Routes>
  )
}
