import { useCallback, useEffect, useState } from 'react'
import { USE_LABELS, type ApprovedStory } from '@/lib/pinText'

/** An approved story as the Approved tab shows it: the shared list plus a text excerpt. */
type ApprovedItem = ApprovedStory & { excerpt: string; hasSinglePhoto: boolean }

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; stories: ApprovedItem[] }

type RemoveAction = 'remove_photos' | 'remove_story'

async function fetchApproved(passphrase: string): Promise<ApprovedItem[]> {
  const res = await fetch('/api/review/approved', { headers: { Authorization: `Bearer ${passphrase}` } })
  if (res.status === 401) throw new Error('unauthorized')
  if (!res.ok) throw new Error('failed to load')
  const data = (await res.json()) as { stories: ApprovedItem[] }
  return data.stories
}

async function removeFromStory(passphrase: string, id: string, action: RemoveAction, reason: string) {
  const res = await fetch(`/api/review/${id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${passphrase}`, 'content-type': 'application/json' },
    body: JSON.stringify({ action, reason }),
  })
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(data?.error || 'The removal failed.')
  }
}

const COPY: Record<RemoveAction, { reasonPrompt: string; confirm: string }> = {
  remove_photos: {
    reasonPrompt: 'Reason for removing the photos (required):',
    confirm:
      'Delete this story\'s photos for good? They cannot be brought back. The written story stays on the site.',
  },
  remove_story: {
    reasonPrompt: 'Reason for removing the story (required):',
    confirm:
      'Take this story down and delete its photos for good? The text and name are erased and cannot be brought back.',
  },
}

/**
 * The Approved tab: every approved story with Remove photos and Remove story, for a contributor
 * who asks to come down but lost their private link. Both ask for a reason and then a confirm;
 * Cancel at either step sends nothing.
 */
export default function ApprovedView({ passphrase }: { passphrase: string }) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(() => {
    return fetchApproved(passphrase).then(
      (stories) => setState({ kind: 'ready', stories }),
      (error: Error) =>
        setState({
          kind: 'error',
          message:
            error.message === 'unauthorized'
              ? 'The passphrase was not accepted. Reload the page and unlock again.'
              : 'The approved stories did not load. Try again in a bit.',
        })
    )
  }, [passphrase])

  useEffect(() => {
    // Not a synchronous setState: the load callback sets state once the response arrives.
    void load()
  }, [load])

  async function handleRemove(story: ApprovedItem, action: RemoveAction) {
    const answer = window.prompt(COPY[action].reasonPrompt)
    if (answer === null) return
    const reason = answer.trim()
    if (!reason) {
      setNotice('A reason is needed before anything is removed.')
      return
    }
    if (!window.confirm(COPY[action].confirm)) return

    setNotice('')
    setBusyId(story.id)
    try {
      await removeFromStory(passphrase, story.id, action, reason)
      setNotice(action === 'remove_photos' ? 'The photos are removed.' : 'The story is removed.')
      await load()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The removal failed.')
    } finally {
      setBusyId(null)
    }
  }

  if (state.kind === 'loading') return <p className="text-body text-ink-muted">Loading approved stories.</p>
  if (state.kind === 'error') {
    return (
      <p className="text-body text-alert" role="alert">
        {state.message}
      </p>
    )
  }

  return (
    <div>
      <h1 className="font-serif text-h1 text-ink">Approved ({state.stories.length})</h1>
      <p className="mt-2 text-body text-ink-muted">
        Removing photos deletes them for good and leaves the written story up. Removing a story takes down the text
        and the photos. Both are recorded with your reason.
      </p>
      {notice && (
        <p className="mt-4 text-body text-ink" role="status">
          {notice}
        </p>
      )}

      {state.stories.length === 0 && <p className="mt-8 text-body text-ink-muted">No approved stories.</p>}

      <ul className="mt-8 flex flex-col gap-4">
        {state.stories.map((story) => {
          const hasPhotos = story.photos.length > 0 || story.hasSinglePhoto
          const busy = busyId === story.id
          return (
            <li key={story.id} className="rounded-lg border border-line bg-surface-raised p-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                {story.photos.length > 0 && (
                  <div className="flex shrink-0 gap-2">
                    {story.photos.map((photo) => (
                      <img
                        key={photo.kind}
                        src={photo.url}
                        alt=""
                        loading="lazy"
                        className="aspect-[2/3] w-16 rounded-sm object-cover"
                      />
                    ))}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-body text-ink">{story.displayName || 'Anonymous'}</p>
                  <p className="mt-1 text-caption text-ink-muted">
                    {story.id} · approved {new Date(story.approvedAt).toLocaleDateString()}
                  </p>
                  <p className="mt-2 whitespace-pre-line text-body text-ink">{story.excerpt}</p>
                  <ul className="mt-2 flex flex-wrap gap-2" aria-label="Ticked uses">
                    {story.uses.map((use) => (
                      <li key={use} className="rounded-sm bg-growth-soft px-2 py-0.5 text-caption text-ink">
                        {USE_LABELS[use as keyof typeof USE_LABELS]}
                      </li>
                    ))}
                  </ul>
                  {!hasPhotos && <p className="mt-2 text-caption text-ink-muted">No photos.</p>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                {hasPhotos && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRemove(story, 'remove_photos')}
                    className="min-h-11 rounded-md border border-alert px-4 py-2 text-label text-alert hover:bg-alert/10 disabled:opacity-50"
                  >
                    Remove photos
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRemove(story, 'remove_story')}
                  className="min-h-11 rounded-md bg-alert px-4 py-2 text-label text-on-trust hover:opacity-90 disabled:opacity-50"
                >
                  Remove story
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
