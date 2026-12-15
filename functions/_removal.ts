import type { Env } from './_lib'

// Taking a story's photos, or the whole story, down. The contributor's own manage link
// (WIQD-16) and the moderator's Remove buttons (WIQD-18) share this one path, so the two
// behave the same: photos only keeps the written story live; the whole story blanks it.

export type RemovalAction = 'photos' | 'story'

export type RemovalResult =
  // `before` holds the results of the caller's own statements, `results` the removal's:
  // photos: [mark photos, clear photo_key]; story: [mark photos, status withdrawn, consent].
  | { ok: true; before: D1Result[]; results: D1Result[] }
  | { ok: false; error: 'delete_failed' | 'record_failed' }

interface PhotoKeyRow {
  r2_key: string
}

/**
 * R2 first, D1 second. If the delete throws, D1 is untouched and the same request can be retried;
 * flipping the rows first would leave the photos public with nothing pointing at them.
 * A delete that fails part way may already have removed some objects, so callers promise no more
 * than a retry.
 *
 * Every D1 update is guarded by the state it expects to change, so two removals racing each other
 * (two tabs, a double tap) change each row once and only the one that changed it reports a change.
 * `before` statements run first in the same batch, so they see the state the removal is about to change.
 */
export async function removeStoryMedia(
  env: Env,
  story: { id: string; photo_key: string | null },
  action: RemovalAction,
  now: string,
  before: D1PreparedStatement[] = []
): Promise<RemovalResult> {
  const { results: photoRows } = await env.DB.prepare(`SELECT r2_key FROM story_photos WHERE story_id = ?`)
    .bind(story.id)
    .all<PhotoKeyRow>()

  // Every photo object this story ever had, pair and legacy. A key already gone from R2 counts as deleted.
  const keys = new Set(photoRows.map((photo) => photo.r2_key))
  if (story.photo_key) keys.add(story.photo_key)

  if (keys.size > 0) {
    try {
      await env.MEDIA.delete([...keys])
    } catch (error) {
      console.error('removal: photo delete failed', error)
      return { ok: false, error: 'delete_failed' }
    }
  }

  const markPhotos = env.DB.prepare(
    `UPDATE story_photos SET withdrawn_at = ? WHERE story_id = ? AND withdrawn_at IS NULL`
  ).bind(now, story.id)

  // By now the photo objects are already gone from R2, so a D1 failure here is retryable (the retry
  // deletes nothing new and runs these again) but the caller must not claim the removal finished.
  let all: D1Result[]
  try {
    all = await env.DB.batch([
      ...before,
      markPhotos,
      ...(action === 'photos'
        ? [
            // The single photo of a story without a pair lives in this column.
            env.DB.prepare(`UPDATE stories SET photo_key = NULL WHERE id = ? AND photo_key IS NOT NULL`).bind(story.id),
          ]
        : [
            // The whole story: text and name blanked, email cleared. The token hash stays so the link can say "removed".
            // story_text is NOT NULL, so it is blanked to an empty string.
            env.DB.prepare(
              `UPDATE stories SET status = 'withdrawn', story_text = '', display_name = NULL, photo_key = NULL
               WHERE id = ? AND status != 'withdrawn'`
            ).bind(story.id),
            // A no-op for a story with no consent row.
            env.DB.prepare(
              `UPDATE story_consents SET email = NULL, withdrawn_at = ? WHERE story_id = ? AND withdrawn_at IS NULL`
            ).bind(now, story.id),
          ]),
    ])
  } catch (error) {
    console.error('removal: record update failed', error)
    return { ok: false, error: 'record_failed' }
  }

  return { ok: true, before: all.slice(0, before.length), results: all.slice(before.length) }
}
