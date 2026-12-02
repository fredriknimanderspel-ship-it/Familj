import { useEffect, useMemo, useState } from 'react'
import { useAccessToken } from '@nhost/react'
import { createClient as createWsClient } from 'graphql-ws'
import { nhost } from './nhost'

/** Global listeners notified with the latest GraphQL query error (for the UI banner). */
type ErrListener = (msg: string | null) => void
const errListeners = new Set<ErrListener>()
export function onQueryError(fn: ErrListener) {
  errListeners.add(fn)
  return () => {
    errListeners.delete(fn)
  }
}
function notifyQueryError(msg: string | null) {
  errListeners.forEach((f) => f(msg))
}

const errText = (e: unknown): string => {
  if (e && typeof e === 'object' && 'message' in e) {
    const m = (e as { message: unknown }).message
    if (Array.isArray(m)) return m.map((x) => (x?.message ?? JSON.stringify(x))).join('; ')
    return typeof m === 'string' ? m : JSON.stringify(m)
  }
  return String(e)
}

/**
 * Runs a GraphQL subscription over the Hasura websocket (instant updates for
 * both of you) and additionally polls over HTTP (initial load + fallback if
 * websockets are blocked by a proxy). The `subscription` document is used for
 * the websocket; a matching `query` is derived for HTTP.
 * Errors are returned AND broadcast via onQueryError so the UI can show them.
 */
export function useLiveQuery<T>(
  subscriptionDoc: string,
  variables?: Record<string, unknown>,
  pollMs = 5000,
) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const token = useAccessToken()
  const varsKey = JSON.stringify(variables ?? {})
  const vars = useMemo(() => variables, [varsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // HTTP: initial load + polling
  useEffect(() => {
    let cancelled = false
    const queryDoc = subscriptionDoc.replace(/^\s*subscription/, 'query')
    const load = async () => {
      try {
        // Positional form — the object form drops `variables` (see api.ts).
        const res = await nhost.graphql.request<T>(queryDoc, vars ?? {})
        if (cancelled) return
        if (res.data) {
          setData(res.data)
          setError(null)
          notifyQueryError(null)
        }
        if (res.error) {
          const m = errText(res.error)
          setError(m)
          notifyQueryError(m)
          console.error('[nhost]', res.error)
        }
      } catch (e) {
        if (cancelled) return
        const m = errText(e)
        setError(m)
        notifyQueryError(m)
        console.error('[nhost]', e)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    const id = setInterval(load, pollMs)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [subscriptionDoc, varsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Websocket: instant updates
  useEffect(() => {
    if (!token) return
    const client = createWsClient({
      url: nhost.graphql.wsUrl,
      lazy: true,
      retryAttempts: 3,
      connectionParams: () => ({ headers: { Authorization: `Bearer ${token}` } }),
    })
    const dispose = client.subscribe(
      { query: subscriptionDoc, variables: vars },
      {
        next: (msg) => {
          if (msg.data) {
            setData(msg.data as T)
            setLoading(false)
          }
        },
        error: (e) => console.error('[ws]', e),
        complete: () => {},
      },
    )
    return () => {
      dispose()
      client.dispose()
    }
  }, [token, subscriptionDoc, varsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  return { data, loading, error }
}
