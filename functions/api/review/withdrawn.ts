import { json, reviewGate, type Env } from '../../_lib'
import { parseUses } from '../../_uses'

// Everything taken down, by the contributor or a moderator (WIQD-18), so a pin made from it can
// always be taken down by hand even if the notice email never sent. Two kinds of entry:
//   story:  status withdrawn (text, name and email are blanked, so none of them appear here)
//   photos: a story still approved whose photos came down
// Newest first. Only ids, dates, ticked uses and the moderator's own reason are returned.

interface RemovalRow {
  id: string
  uses: string | null
  /** Contributor's removal time, from the consent row (story) or story_photos (photos). */
  own_at: string | null
  mod_at: string | null
  mod_reason: string | null
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const denied = await reviewGate(request, env)
  if (denied) return denied

  const modAt = (action: string) =>
    `(SELECT removed_at FROM story_removals r WHERE r.story_id = s.id AND r.action = '${action}' ORDER BY r.id DESC LIMIT 1)`
  const modReason = (action: string) =>
    `(SELECT reason FROM story_removals r WHERE r.story_id = s.id AND r.action = '${action}' ORDER BY r.id DESC LIMIT 1)`

  const [{ results: stories }, { results: photoSets }] = await Promise.all([
    env.DB.prepare(
      `SELECT s.id, c.uses, c.withdrawn_at AS own_at, ${modAt('story')} AS mod_at, ${modReason('story')} AS mod_reason
       FROM stories s
       LEFT JOIN story_consents c ON c.story_id = s.id
       WHERE s.status = 'withdrawn'`
    ).all<RemovalRow>(),
    env.DB.prepare(
      `SELECT * FROM (
         SELECT s.id, c.uses,
                (SELECT MAX(p.withdrawn_at) FROM story_photos p WHERE p.story_id = s.id) AS own_at,
                ${modAt('photos')} AS mod_at, ${modReason('photos')} AS mod_reason
         FROM stories s
         LEFT JOIN story_consents c ON c.story_id = s.id
         WHERE s.status = 'approved'
       ) WHERE own_at IS NOT NULL OR mod_at IS NOT NULL`
    ).all<RemovalRow>(),
  ])

  const entry = (kind: 'story' | 'photos') => (row: RemovalRow) => ({
    id: row.id,
    kind,
    // The moderator's record is the one that says who did it; without it the contributor did.
    by: row.mod_at ? ('moderator' as const) : ('contributor' as const),
    at: row.mod_at ?? row.own_at ?? '',
    reason: row.mod_reason,
    uses: parseUses(row.uses),
  })

  const removals = [...stories.map(entry('story')), ...photoSets.map(entry('photos'))].sort((a, b) =>
    a.at < b.at ? 1 : a.at > b.at ? -1 : 0
  )

  return json({ removals })
}
