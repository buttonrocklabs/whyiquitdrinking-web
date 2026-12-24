// Test-only Worker (WIQD-23): routes a request to the real Pages Function handlers,
// bundled by scripts/pages-functions.test.mjs and run in Miniflare. Not deployed.
import * as manage from '../../functions/api/manage/[token]'
import * as moderate from '../../functions/api/review/[id]'
import * as pending from '../../functions/api/review/pending'
import * as media from '../../functions/media/[[path]]'
import type { Env } from '../../functions/_lib'

type Handler = (context: unknown) => Response | Promise<Response>

function route(method: string, path: string): [unknown, Record<string, string | string[]>] | null {
  const [first, second, third] = path.split('/').slice(1)
  if (first === 'media') return [media.onRequestGet, { path: path.split('/').slice(2) }]
  if (first !== 'api') return null
  if (second === 'manage') {
    return [method === 'POST' ? manage.onRequestPost : manage.onRequestGet, { token: third }]
  }
  if (second === 'review') {
    return third === 'pending' ? [pending.onRequestGet, {}] : [moderate.onRequestPost, { id: third }]
  }
  return null
}

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }) {
    const match = route(request.method, new URL(request.url).pathname)
    if (!match) return new Response('No route', { status: 501 })
    const [handler, params] = match
    return (handler as Handler)({ request, env, params, waitUntil: ctx.waitUntil.bind(ctx) })
  },
}
