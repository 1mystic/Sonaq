import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { getExercise } from '@/content'
import { useProgress } from '@/store'
import { Button, EmptyState, Screen } from '@/ui'
import type { ExerciseResult } from '@/types'
import ExercisePlayer from './ExercisePlayer'

export default function ExerciseScreen() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const loc = useLocation()
  const exercise = getExercise(id)
  const back = () => (loc.key === 'default' ? navigate('/', { replace: true }) : navigate(-1))

  if (!exercise) {
    return (
      <Screen>
        <EmptyState title="Exercise not found" body="That exercise doesn't exist or has moved." action={<Button onClick={back}>Go back</Button>} />
      </Screen>
    )
  }
  const done = (result: ExerciseResult) => {
    useProgress.getState().addResult(result, exercise)
    back()
  }
  return <ExercisePlayer key={exercise.id} exercise={exercise} onDone={done} onExit={back} />
}
