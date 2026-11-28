import { useEffect, useState } from 'react'
import { api } from './api'

type State<T> = { data: T | null; error: string | null; loading: boolean }

// Loads data from the backend. Pass null to skip. refreshMs > 0 reloads it every few seconds.
export function useApi<T>(path: string | null, refreshMs = 0) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: path !== null })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!refreshMs) return
    const id = setInterval(() => setTick((t) => t + 1), refreshMs)
    return () => clearInterval(id)
  }, [refreshMs])

  useEffect(() => {
    if (path === null) {
      setState({ data: null, error: null, loading: false })
      return
    }
    let cancelled = false
    setState((s) => ({ ...s, loading: s.data === null, error: null }))
    api<T>(path)
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false })
      })
      .catch((e: Error) => {
        if (!cancelled) setState((s) => ({ data: s.data, error: e.message, loading: false }))
      })
    return () => {
      cancelled = true
    }
  }, [path, tick])

  return state
}
