import { json, photosByStory, reviewGate, type Env, type PhotoRow, type StoryRow } from '../../_lib'
import { parseUses } from '../../_uses'

type ApprovedRow = Pick<StoryRow, 'id' | 'display_name'> & {
  approved_at: string
  uses: string | null
  /** The first 141 characters of the story, so the list can cut at 140 and know whether it did. */
  excerpt: string
  has_single_photo: number
}

const EXCERPT_CHARS = 140

/** The first 140 characters, with an ellipsis when the story goes on. Counts characters, not UTF-16 halves. */
function excerptOf(text: string): string {
  const chars = Array.from(text)
  return chars.length > EXCERPT_CHARS ? `${chars.slice(0, EXCERPT_CHARS).join('').trimEnd()}…` : text
}

// Moderator list of approved stories with their live photos and ticked uses. The pin
// builder (WIQD-14) asks for pair=1; the counts view (WIQD-17) and the Approved tab (WIQD-18)
// read the full list.
//
// What never appears: a story whose status is anything but approved (so a withdrawn story
// is out), a story whose consent row has withdrawn_at set, and any photo with withdrawn_at
// set. A story left with only one live photo has no pair, which is why pair=1 drops it.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const denied = await reviewGate(request, env)
  if (denied) return denied

  const pairOnly = new URL(request.url).searchParams.get('pair') === '1'

  // The same filter runs in both queries, so the photo query never needs bound ids.
  const approvedStories = `
    FROM stories s
    LEFT JOIN story_consents c ON c.story_id = s.id
    WHERE s.status = 'approved' AND c.withdrawn_at IS NULL`

  const [{ results }, { results: photoRows }] = await Promise.all([
    env.DB.prepare(
      `SELECT s.id, s.display_name, COALESCE(s.reviewed_at, s.submitted_at) AS approved_at, c.uses,
              substr(s.story_text, 1, ${EXCERPT_CHARS + 1}) AS excerpt,
              s.photo_key IS NOT NULL AS has_single_photo
       ${approvedStories}
       ORDER BY approved_at DESC`
    ).all<ApprovedRow>(),
    env.DB.prepare(
      `SELECT story_id, kind, r2_key, taken_on
       FROM story_photos
       WHERE withdrawn_at IS NULL
         AND story_id IN (SELECT s.id ${approvedStories})`
    ).all<PhotoRow>(),
  ])
  const photos = photosByStory(photoRows)

  const stories = results
    .map((row) => ({
      id: row.id,
      displayName: row.display_name,
      approvedAt: row.approved_at,
      uses: parseUses(row.uses),
      photos: photos.get(row.id) ?? [],
      excerpt: excerptOf(row.excerpt),
      // A story from before the pair keeps one photo in photo_key, which the pair list does not carry.
      hasSinglePhoto: row.has_single_photo === 1,
    }))
    .filter(
      (story) =>
        !pairOnly ||
        (story.photos.some((photo) => photo.kind === 'before') &&
          story.photos.some((photo) => photo.kind === 'after'))
    )

  return json({ stories })
}
