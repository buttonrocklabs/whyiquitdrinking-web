// Share preview tags (Open Graph and Twitter card) and the sitemap, as plain string
// functions so they run under node --test. No imports on purpose.

const SITE = 'https://whyiquitdrinking.com'
const SITE_NAME = 'Why I Quit Drinking'
export const DEFAULT_IMAGE = `${SITE}/share.png`

/** The block in index.html that holds the default tags; a story page swaps it whole. */
const BLOCK = /<!-- share-tags:start -->[\s\S]*?<!-- share-tags:end -->/

export interface ShareStory {
  id: string
  displayName: string | null
  storyText: string
  /** R2 key of a photo that is publicly visible right now, or null. */
  photoKey: string | null
}

export function escapeAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** One line of at most `max` characters, cut at a word where there is one. */
export function summarize(text: string, max = 200): string {
  const line = text.replace(/\s+/g, ' ').trim()
  const chars = Array.from(line)
  if (chars.length <= max) return line
  const cut = chars.slice(0, max - 3).join('')
  const space = cut.lastIndexOf(' ')
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}...`
}

/** The head block for one approved story. Every value from the story is escaped. */
export function storyTags(story: ShareStory): string {
  const name = story.displayName ? summarize(story.displayName, 60) : ''
  const title = name ? `Why ${name} quit drinking` : 'One reason someone quit drinking'
  const description = summarize(story.storyText)
  const image = story.photoKey ? `${SITE}/media/${story.photoKey.split('/').map(encodeURIComponent).join('/')}` : DEFAULT_IMAGE
  const url = `${SITE}/stories/${encodeURIComponent(story.id)}`

  const meta = (attr: 'name' | 'property', key: string, value: string) =>
    `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`
  return [
    '<!-- share-tags:start -->',
    meta('name', 'description', description),
    meta('property', 'og:type', 'article'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    `<title>${escapeAttr(`${title} | ${SITE_NAME}`)}</title>`,
    '<!-- share-tags:end -->',
  ].join('\n    ')
}

export function withStoryTags(html: string, story: ShareStory): string {
  // A function, so a "$" in story text is never read as a replacement pattern.
  return html.replace(BLOCK, () => storyTags(story))
}

/** Public pages only. /review and /manage/ are private and never listed. */
const PUBLIC_PATHS = ['/', '/share']

export function sitemapXml(storyIds: string[]): string {
  const urls = [...PUBLIC_PATHS, ...storyIds.map((id) => `/stories/${encodeURIComponent(id)}`)]
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((path) => `  <url><loc>${escapeAttr(SITE + path)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n')
}
