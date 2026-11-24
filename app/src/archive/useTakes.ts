import { useCallback, useEffect, useState } from 'react'
import { listTakes, subscribeArchive } from './db'
import type { Take, TakeFilter } from './types'

/** Reactive list of takes; refreshes after any archive change. */
export function useTakes(filter: TakeFilter = {}): { takes: Take[]; loading: boolean; error: string | null; reload: () => void } {
  const [takes, setTakes] = useState<Take[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(filter)
  const reload = useCallback(() => {
    listTakes(JSON.parse(key) as TakeFilter)
      .then((t) => { setTakes(t); setError(null) })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not read recordings.'))
      .finally(() => setLoading(false))
  }, [key])
  useEffect(() => { reload(); return subscribeArchive(reload) }, [reload])
  return { takes, loading, error, reload }
}
