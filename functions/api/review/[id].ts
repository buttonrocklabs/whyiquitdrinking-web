import { json, reviewGate, type Env } from '../../_lib'
import { removeStoryMedia, type RemovalAction } from '../../_removal'

interface ReviewAction {
  action: 'approve' | 'reject' | 'remove_photos' | 'remove_story'
  rejectReason?: string
  /** Required for the two remove actions. */
  reason?: string
}

const MAX_REMOVAL_REASON = 500

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const denied = await reviewGate(request, env)
  if (denied) return denied

  const id = String(params.id)
  const body = (await request.json()) as Partial<ReviewAction>

  if (
    body.action !== 'approve' &&
    body.action !== 'reject' &&
    body.action !== 'remove_photos' &&
    body.action !== 'remove_story'
  ) {
    return json(
      { ok: false, error: "action must be 'approve', 'reject', 'remove_photos' or 'remove_story'" },
      { status: 400 }
    )
  }

  if (body.action === 'remove_photos' || body.action === 'remove_story') {
    return remove(env, id, body.action === 'remove_photos' ? 'photos' : 'story', body.reason)
  }

  if (body.action === 'reject') {
    return reject(env, id, body.rejectReason ?? null)
  }

  const result = await env.DB.prepare(
    `UPDATE stories
     SET status = 'approved', reviewed_at = ?, reviewer = 'moderator', reject_reason = NULL
     WHERE id = ? AND status = 'pending'`
  )
    .bind(new Date().toISOString(), id)
    .run()

  if (result.meta.changes === 0) {
    return json({ ok: false, error: 'story not found or already reviewed' }, { status: 404 })
  }

  return json({ ok: true, id, status: 'approved' })
}

// A rejected story comes down with its photos. The story is claimed first, with a guarded
// UPDATE from pending to rejected, and only the request that wins the claim may delete anything:
// a story another moderator approved in the same moment fails the claim, so no photo of a live
// story is ever deleted. The R2 delete comes second. If it throws, the story is already rejected
// (its photos are not public, and a rejected story never reaches the site), and pressing reject
// again on a rejected story with live photos resumes the deletion.
async function reject(env: Env, id: string, rejectReason: string | null): Promise<Response> {
  const story = await env.DB.prepare(`SELECT status, photo_key FROM stories WHERE id = ?`)
    .bind(id)
    .first<{ status: string; photo_key: string | null }>()

  const alreadyReviewed = () => json({ ok: false, error: 'story not found or already reviewed' }, { status: 404 })

  if (!story) return alreadyReviewed()

  const reviewedAt = new Date().toISOString()
  if (story.status === 'pending') {
    const claim = await env.DB.prepare(
      `UPDATE stories
       SET status = 'rejected', reviewed_at = ?, reviewer = 'moderator', reject_reason = ?
       WHERE id = ? AND status = 'pending'`
    )
      .bind(reviewedAt, rejectReason, id)
      .run()
    // Someone approved or rejected it between the read and the claim: nothing is deleted.
    if (claim.meta.changes === 0) return alreadyReviewed()
  } else if (story.status !== 'rejected') {
    // Approved or withdrawn: live or gone, never this route's to delete.
    return alreadyReviewed()
  }

  const { results: photos } = await env.DB.prepare(
    `SELECT r2_key FROM story_photos WHERE story_id = ? AND withdrawn_at IS NULL`
  )
    .bind(id)
    .all<{ r2_key: string }>()

  // The pair photos plus the legacy single photo. A key already gone from R2 counts as deleted.
  const keys = new Set(photos.map((photo) => photo.r2_key))
  if (story.photo_key) keys.add(story.photo_key)

  // A repeat reject on a rejected story with nothing left to delete is a story already reviewed.
  if (story.status === 'rejected' && keys.size === 0) return alreadyReviewed()

  if (keys.size > 0) {
    try {
      await env.MEDIA.delete([...keys])
    } catch (error) {
      console.error('review reject: photo delete failed', error)
      return json(
        { ok: false, error: 'The story is rejected but its photos are not deleted yet. Press Reject again.' },
        { status: 500 }
      )
    }
  }

  await env.DB.batch([
    env.DB.prepare(`UPDATE stories SET photo_key = NULL WHERE id = ? AND status = 'rejected' AND photo_key IS NOT NULL`).bind(id),
    env.DB.prepare(`UPDATE story_photos SET withdrawn_at = ? WHERE story_id = ? AND withdrawn_at IS NULL`).bind(
      reviewedAt,
      id
    ),
  ])

  return json({ ok: true, id, status: 'rejected' })
}

// A moderator takes an approved story, or only its photos, down (WIQD-18): for someone who asks
// to be removed but lost their private link. Same behaviour as the contributor's own buttons:
// photos only leaves the written story live, the whole story blanks it. Both are recorded in
// story_removals with the moderator's reason. The photo objects are deleted from R2 for good,
// which is why the page asks twice; the story_removals row is the only record that is kept.
async function remove(env: Env, id: string, action: RemovalAction, rawReason: unknown): Promise<Response> {
  const reason = typeof rawReason === 'string' ? rawReason.trim() : ''
  if (!reason) {
    return json({ ok: false, error: 'A reason is required.' }, { status: 400 })
  }
  if (reason.length > MAX_REMOVAL_REASON) {
    return json({ ok: false, error: `The reason is too long (${MAX_REMOVAL_REASON} characters at most).` }, { status: 400 })
  }

  const story = await env.DB.prepare(`SELECT id, status, photo_key FROM stories WHERE id = ?`)
    .bind(id)
    .first<{ id: string; status: string; photo_key: string | null }>()
  if (!story) {
    return json({ ok: false, error: 'story not found' }, { status: 404 })
  }
  // Repeating a removal is harmless: a story already removed reports that, whichever action came in.
  if (story.status === 'withdrawn') {
    return json({ ok: true, state: 'story_removed', changed: false })
  }
  if (story.status !== 'approved') {
    return json({ ok: false, error: 'Only an approved story can be removed here.' }, { status: 409 })
  }

  // The record is inserted first, inside the same batch, and only when the removal has something left to
  // change, so a repeat (or the loser of a race) adds no row. It runs before the updates, so it sees the
  // state they are about to change.
  const now = new Date().toISOString()
  const record =
    action === 'photos'
      ? env.DB.prepare(
          `INSERT INTO story_removals (story_id, action, reason, removed_at)
           SELECT ?, 'photos', ?, ?
           WHERE EXISTS (SELECT 1 FROM story_photos WHERE story_id = ? AND withdrawn_at IS NULL)
              OR EXISTS (SELECT 1 FROM stories WHERE id = ? AND photo_key IS NOT NULL)`
        ).bind(id, reason, now, id, id)
      : env.DB.prepare(
          `INSERT INTO story_removals (story_id, action, reason, removed_at)
           SELECT ?, 'story', ?, ?
           WHERE EXISTS (SELECT 1 FROM stories WHERE id = ? AND status != 'withdrawn')`
        ).bind(id, reason, now, id)

  const removal = await removeStoryMedia(env, story, action, now, [record])
  if (!removal.ok) {
    return removal.error === 'delete_failed'
      ? json({ ok: false, error: 'Could not remove the photos. Try again.' }, { status: 500 })
      : json({ ok: false, error: 'The photos are gone but the record did not save. Press the button again.' }, { status: 500 })
  }

  return json({
    ok: true,
    state: action === 'photos' ? 'photos_removed' : 'story_removed',
    changed: (removal.before[0]?.meta.changes ?? 0) > 0,
  })
}
