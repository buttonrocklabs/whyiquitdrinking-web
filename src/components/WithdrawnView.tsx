import { useEffect, useState } from 'react'
import { USE_LABELS } from '@/lib/pinText'

interface Removal {
  id: string
  kind: 'story' | 'photos'
  by: 'moderator' | 'contributor'
  at: string
  reason: string | null
  uses: string[]
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; removals: Removal[] }

async function fetchWithdrawn(passphrase: string): Promise<Removal[]> {
  const res = await fetch('/api/review/withdrawn', { headers: { Authorization: `Bearer ${passphrase}` } })
  if (res.status === 401) throw new Error('unauthorized')
  if (!res.ok) throw new Error('failed to load')
  const data = (await res.json()) as { removals: Removal[] }
  return data.removals
}

/**
 * The Withdrawn tab: everything taken down, newest first, with the uses the contributor ticked.
 * A Pins use is the cue to check Pinterest and take the pin down by hand. No story text or name
 * is shown, because both are erased when a story comes down.
 */
export default function WithdrawnView({ passphrase }: { passphrase: string }) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetchWithdrawn(passphrase).then(
      (removals) => {
        if (!cancelled) setState({ kind: 'ready', removals })
      },
      (error: Error) => {
        if (cancelled) return
        setState({
          kind: 'error',
          message:
            error.message === 'unauthorized'
              ? 'The passphrase was not accepted. Reload the page and unlock again.'
              : 'The withdrawn list did not load. Try again in a bit.',
        })
      }
    )
    return () => {
      cancelled = true
    }
  }, [passphrase])

  if (state.kind === 'loading') return <p className="text-body text-ink-muted">Loading withdrawn stories.</p>
  if (state.kind === 'error') {
    return (
      <p className="text-body text-alert" role="alert">
        {state.message}
      </p>
    )
  }

  return (
    <div>
      <h1 className="font-serif text-h1 text-ink">Withdrawn ({state.removals.length})</h1>
      <p className="mt-2 text-body text-ink-muted">
        Stories and photo sets that came down, by the contributor or by a moderator. If Pins is ticked, check
        Pinterest for a pin made from the story.
      </p>

      {state.removals.length === 0 && <p className="mt-8 text-body text-ink-muted">Nothing has been withdrawn.</p>}

      <ul className="mt-8 flex flex-col gap-4">
        {state.removals.map((removal) => (
          <li key={`${removal.id}-${removal.kind}`} className="rounded-lg border border-line bg-surface-raised p-4">
            <p className="text-body text-ink">{removal.kind === 'story' ? 'Whole story removed' : 'Photos removed'}</p>
            <p className="mt-1 text-caption text-ink-muted">
              {removal.id} · {removal.at ? new Date(removal.at).toLocaleDateString() : 'date unknown'} · by the{' '}
              {removal.by}
            </p>
            {removal.reason && <p className="mt-2 text-caption text-ink-muted">Reason: {removal.reason}</p>}
            <ul className="mt-2 flex flex-wrap gap-2" aria-label="Ticked uses">
              {removal.uses.length === 0 && <li className="text-caption text-ink-muted">No uses recorded.</li>}
              {removal.uses.map((use) => (
                <li
                  key={use}
                  className={`rounded-sm px-2 py-0.5 text-caption text-ink ${
                    use === 'pins' ? 'bg-brand/20 font-semibold' : 'bg-growth-soft'
                  }`}
                >
                  {USE_LABELS[use as keyof typeof USE_LABELS]}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}
