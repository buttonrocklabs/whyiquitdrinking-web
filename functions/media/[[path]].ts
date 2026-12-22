import { reviewGate, type Env } from '../_lib'

// The only types a contributor's upload is ever stored as (see IMAGE_TYPES in _lib.ts), plus gif.
const SERVED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

/** Every response from here, errors included, carries the same two safeguards against a file being run as a page. */
function guard(headers: Headers): Headers {
  headers.set('x-content-type-options', 'nosniff')
  headers.set('content-security-policy', 'sandbox')
  return headers
}

function notFound(): Response {
  return new Response('Not found', { status: 404, headers: guard(new Headers()) })
}

/**
 * True only when the key belongs to a photo that is publicly visible: its story is approved, the
 * contributor has not withdrawn consent, and (for a pair photo) the photo itself is not withdrawn.
 * Everything else, including keys that exist nowhere, reads as not visible.
 */
async function isPubliclyVisible(env: Env, key: string): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT 1 AS visible
     FROM stories s
     LEFT JOIN story_consents c ON c.story_id = s.id
     WHERE s.status = 'approved'
       AND c.withdrawn_at IS NULL
       AND (
         s.photo_key = ?1
         OR EXISTS (
           SELECT 1 FROM story_photos p
           WHERE p.story_id = s.id AND p.r2_key = ?1 AND p.withdrawn_at IS NULL
         )
       )
     LIMIT 1`
  )
    .bind(key)
    .first()
  return row !== null
}

// Public path: /media/<key> serves only a photo that is publicly visible, otherwise 404 (never
// 403, so a pending, rejected or withdrawn photo's existence is not confirmed).
// Moderator path: /media/preview/<key> serves any stored photo to a request carrying the review
// passphrase, so the Review tab can show pending photos. Its URLs are only ever handed out by
// moderator routes, and the client fetches them with the Authorization header.
export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const segments = (Array.isArray(params.path) ? params.path : [params.path]).filter(
    (segment): segment is string => Boolean(segment)
  )
  const preview = segments[0] === 'preview'
  const key = (preview ? segments.slice(1) : segments).join('/')
  if (!key) {
    return notFound()
  }

  if (preview) {
    const denied = await reviewGate(request, env)
    if (denied) return new Response(denied.body, { status: denied.status, headers: guard(new Headers(denied.headers)) })
  } else if (!(await isPubliclyVisible(env, key))) {
    return notFound()
  }

  const object = await env.MEDIA.get(key)
  if (!object) {
    return notFound()
  }

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('etag', object.httpEtag)
  // Public photos are re-checked against D1 on every request, so a withdrawn photo stops being
  // served at once. no-store keeps browsers and the Cloudflare edge from holding a copy that
  // outlives the withdrawal (there is no purge: no Cloudflare API token in Env). Moderator
  // previews are private for the same reason.
  headers.set('cache-control', 'no-store')
  // Whatever type R2 holds is passed through only when it is exactly one of the four image
  // types above, never as text/html or svg; anything else is served as opaque bytes. nosniff
  // stops a browser guessing a different type, and sandbox keeps any script in a file opened
  // directly from running.
  if (!SERVED_TYPES.has(headers.get('content-type') ?? '')) headers.set('content-type', 'application/octet-stream')

  return new Response(object.body, { headers: guard(headers) })
}
