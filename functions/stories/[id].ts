import { withStoryTags } from '../../shared/shareMeta'
import type { Env } from '../_lib'

// /stories/:id as a crawler sees it: the app shell with this story's share tags in the head.
// Only an approved story that has not been withdrawn gets its own tags. Every other id
// (pending, rejected, withdrawn, unknown) gets the untouched site defaults and a 404.

interface Row {
  display_name: string | null
  story_text: string
  photo_key: string | null
}

export const onRequest: PagesFunction<Env & { ASSETS: Fetcher }> = async ({ request, env, params, next }) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next()

  const shell = await env.ASSETS.fetch(new URL('/', request.url).toString())
  if (!shell.ok) return next()
  let html = await shell.text()
  let status = 200
  const id = String(params.id)

  try {
    const row = await env.DB.prepare(
      // photo_key: the after photo of a pair, else the single photo. A before photo is never
      // used as a preview image on its own.
      `SELECT s.display_name, s.story_text,
              COALESCE(
                (SELECT p.r2_key FROM story_photos p
                 WHERE p.story_id = s.id AND p.kind = 'after' AND p.withdrawn_at IS NULL
                 LIMIT 1),
                s.photo_key
              ) AS photo_key
       FROM stories s
       LEFT JOIN story_consents c ON c.story_id = s.id
       WHERE s.id = ? AND s.status = 'approved' AND c.withdrawn_at IS NULL`
    )
      .bind(id)
      .first<Row>()

    if (row) {
      html = withStoryTags(html, { id, displayName: row.display_name, storyText: row.story_text, photoKey: row.photo_key })
    } else {
      status = 404
    }
  } catch (error) {
    // The page still loads with the site defaults.
    console.error('story share tags: lookup failed', error)
  }

  const headers = new Headers(shell.headers)
  headers.delete('content-length')
  headers.delete('etag')
  // A withdrawn story must stop showing in previews at once.
  headers.set('cache-control', 'no-store')
  if (status === 404) headers.set('x-robots-tag', 'noindex')
  return new Response(request.method === 'HEAD' ? null : html, { status, headers })
}
