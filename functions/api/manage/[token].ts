import { withdrawNoticeEmail } from '../../_emails'
import {
  hashToken,
  json,
  photoUrl,
  photosByStory,
  sendEmail,
  type Env,
  type PhotoRow,
  type StoryRow,
} from '../../_lib'
import { removeStoryMedia } from '../../_removal'

// The contributor's private manage link (WIQD-16). The token is the only
// credential; story_consents holds its SHA-256 hash, never the token itself.
// Unknown, malformed and revoked tokens all answer the same 404.

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{16,128}$/

/** A manage page is private to whoever holds the link, so nothing about it is cached. */
const PRIVATE = { 'cache-control': 'no-store' }

interface ManageRow {
  id: string
  status: StoryRow['status']
  display_name: string | null
  story_text: string
  photo_key: string | null
  submitted_at: string
  uses: string
  consent_withdrawn_at: string | null
}

type PhotoWithdrawal = PhotoRow & { withdrawn_at: string | null }

async function findStory(env: Env, token: string): Promise<ManageRow | null> {
  if (!TOKEN_SHAPE.test(token)) return null
  // The email column is deliberately not selected: no manage response ever carries it.
  return env.DB.prepare(
    `SELECT s.id, s.status, s.display_name, s.story_text, s.photo_key, s.submitted_at,
            c.uses, c.withdrawn_at AS consent_withdrawn_at
     FROM story_consents c
     JOIN stories s ON s.id = c.story_id
     WHERE c.manage_token_hash = ?`
  )
    .bind(await hashToken(token))
    .first<ManageRow>()
}

function notFound(): Response {
  return json({ ok: false, error: 'not_found' }, { status: 404, headers: PRIVATE })
}

export const onRequestGet: PagesFunction<Env> = async ({ env, params }) => {
  const row = await findStory(env, String(params.token))
  if (!row) return notFound()

  const { results: photoRows } = await env.DB.prepare(
    `SELECT story_id, kind, r2_key, taken_on, withdrawn_at FROM story_photos WHERE story_id = ?`
  )
    .bind(row.id)
    .all<PhotoWithdrawal>()

  const active = photoRows.filter((photo) => photo.withdrawn_at === null)
  const hasPhotos = active.length > 0 || row.photo_key !== null
  // The latest day a photo came down, shown only once none are left.
  const withdrawnDates = photoRows.flatMap((photo) => (photo.withdrawn_at ? [photo.withdrawn_at] : []))
  const photosRemovedOn = !hasPhotos && withdrawnDates.length > 0 ? withdrawnDates.sort().at(-1)! : null

  return json(
    {
      ok: true,
      status: row.status,
      hasPhotos,
      photosRemovedOn,
      storyRemovedOn: row.status === 'withdrawn' ? row.consent_withdrawn_at : null,
      // A removed story has nothing left to show.
      story:
        row.status === 'withdrawn'
          ? null
          : {
              id: row.id,
              displayName: row.display_name,
              storyText: row.story_text,
              photoUrl: photoUrl(row.photo_key),
              photos: photosByStory(active).get(row.id) ?? [],
              submittedAt: row.submitted_at,
            },
    },
    { headers: PRIVATE }
  )
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params, waitUntil }) => {
  let action: unknown
  try {
    action = ((await request.json()) as { action?: unknown } | null)?.action
  } catch {
    action = undefined
  }
  if (action !== 'photos' && action !== 'story') {
    return json({ ok: false, error: "action must be 'photos' or 'story'" }, { status: 400, headers: PRIVATE })
  }

  const row = await findStory(env, String(params.token))
  if (!row) return notFound()

  // Repeating a removal is harmless: a story already removed reports that, whichever action came in.
  if (row.status === 'withdrawn') {
    return json({ ok: true, state: 'story_removed' }, { headers: PRIVATE })
  }

  // The removal itself (R2 first, D1 second, every update guarded) is shared with the moderator's Remove buttons.
  const now = new Date().toISOString()
  const removal = await removeStoryMedia(env, row, action, now)
  if (!removal.ok) {
    return removal.error === 'delete_failed'
      ? json(
          { ok: false, error: 'delete_failed', message: 'Could not remove the photos. Please try again.' },
          { status: 500, headers: PRIVATE }
        )
      : json({ ok: false, error: 'record_failed' }, { status: 500, headers: PRIVATE })
  }
  const { results } = removal

  // Someone has to take down any pin made from this story, and only the request that actually changed
  // something says so. A repeat, or the loser of a race, changed nothing and sends nothing.
  const changed = (result: D1Result | undefined) => (result?.meta.changes ?? 0) > 0
  const tookSomethingDown = action === 'story' ? changed(results[1]) : changed(results[0]) || changed(results[1])
  if (env.WITHDRAW_NOTIFY_EMAIL && tookSomethingDown) {
    let uses: string[] = []
    try {
      const parsed: unknown = JSON.parse(row.uses)
      if (Array.isArray(parsed)) uses = parsed as string[]
    } catch {
      // An unreadable uses column still gets its notice, with the uses left out.
    }
    const photosRemoved = (results[0]?.meta.changes ?? 0) + (row.photo_key && changed(results[1]) ? 1 : 0)
    waitUntil(
      sendEmail(env, {
        to: env.WITHDRAW_NOTIFY_EMAIL,
        ...withdrawNoticeEmail({ storyId: row.id, action, photosRemoved, uses, at: now }),
      }).catch((error) => console.error('manage: withdraw notice failed', error))
    )
  }

  return json({ ok: true, state: action === 'photos' ? 'photos_removed' : 'story_removed' }, { headers: PRIVATE })
}
