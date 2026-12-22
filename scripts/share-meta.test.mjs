import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DEFAULT_IMAGE, sitemapXml, summarize, withStoryTags } from '../shared/shareMeta.ts'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const story = { id: 'abc', displayName: null, storyText: 'I was tired.', photoKey: null }

test('story tags replace the whole default block once', () => {
  const out = withStoryTags(html, story)
  assert.equal(out.match(/og:title/g).length, 1)
  assert.equal(out.match(/<title>/g).length, 1)
  assert.match(out, /og:url" content="https:\/\/whyiquitdrinking\.com\/stories\/abc"/)
  assert.ok(out.includes(`og:image" content="${DEFAULT_IMAGE}"`))
})

test('story text cannot break out of a tag or use replacement patterns', () => {
  const out = withStoryTags(html, { ...story, displayName: '"><script>x</script>', storyText: "$& $' <b>" })
  assert.ok(!out.includes('<script>x'))
  assert.ok(!out.includes('<b>'))
  assert.ok(out.includes('$&amp; $&#39; &lt;b&gt;'))
})

test('a visible photo is the share image', () => {
  const out = withStoryTags(html, { ...story, photoKey: 'stories/abc/after.jpg' })
  assert.ok(out.includes('og:image" content="https://whyiquitdrinking.com/media/stories/abc/after.jpg"'))
})

test('long text is cut at a word', () => {
  const out = summarize('word '.repeat(100))
  assert.ok(out.length <= 200)
  assert.ok(out.endsWith('word...'))
})

test('sitemap lists public pages and the given stories only', () => {
  const xml = sitemapXml(['abc'])
  assert.equal(xml.match(/<loc>/g).length, 3)
  assert.ok(!/review|manage/.test(xml))
})
