import { sitemapXml } from '../shared/shareMeta'
import type { Env } from './_lib'

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  // 50,000 is the sitemap protocol's limit per file, less the fixed pages.
  const { results } = await env.DB.prepare(
    `SELECT s.id
     FROM stories s
     LEFT JOIN story_consents c ON c.story_id = s.id
     WHERE s.status = 'approved' AND c.withdrawn_at IS NULL
     ORDER BY s.submitted_at DESC
     LIMIT 49000`
  ).all<{ id: string }>()

  return new Response(sitemapXml(results.map((row) => row.id)), {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'no-store' },
  })
}
