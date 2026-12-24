// Integration tests for the Pages Functions (WIQD-23): the real handlers, bundled with
// esbuild, against a local D1 and R2 in Miniflare. Nothing here reaches Cloudflare: each
// test gets a fresh in-memory database and bucket, built from schema.sql.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
// Compatibility date and flags come from wrangler.jsonc, so the harness matches Pages.
const config = JSON.parse(read('wrangler.jsonc'))
const schema = read('schema.sql')
  .replace(/--[^\n]*/g, '')
  .split(';')
  .map((sql) => sql.trim())
  .filter(Boolean)

const TOKEN = 'fixture_manage_token_123456'
const PASSPHRASE = 'fixture-passphrase-not-real'
const PHOTO_KEYS = ['legacy.jpg', 'before.jpg', 'after.jpg']

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('fixtures/pages-worker.ts', import.meta.url))],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  write: false,
  logLevel: 'error',
})

/** A fresh Worker with an empty D1 and R2, disposed when the test ends. No BREVO key, so no mail. */
async function fixture(t) {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: bundle.outputFiles[0].text,
    compatibilityDate: config.compatibility_date,
    compatibilityFlags: config.compatibility_flags,
    d1Databases: ['DB'],
    r2Buckets: ['MEDIA'],
    bindings: { REVIEW_PASSPHRASE: PASSPHRASE },
  }))
  t.after(() => mf.dispose())
  const db = await mf.getD1Database('DB')
  const media = await mf.getR2Bucket('MEDIA')
  await db.batch(schema.map((sql) => db.prepare(sql)))

  const call = (path, { body, passphrase } = {}) =>
    mf.dispatchFetch(`https://test.invalid${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        'CF-Connecting-IP': '192.0.2.10',
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(passphrase ? { authorization: `Bearer ${passphrase}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })

  return { db, media, call }
}

/** One story with a consent row, a before and after pair and a legacy single photo, all in R2. */
async function seed({ db, media }, status) {
  const hash = createHash('sha256').update(TOKEN).digest('hex')
  await db.batch([
    db
      .prepare(
        `INSERT INTO stories (id, display_name, story_text, photo_key, status, submitted_at)
         VALUES ('s1', 'Fixture', 'Fixture story', 'legacy.jpg', ?, '2026-12-01T00:00:00Z')`
      )
      .bind(status),
    db
      .prepare(
        `INSERT INTO story_consents
           (story_id, email, uses, consent_text, consent_version, consented_at, manage_token_hash)
         VALUES ('s1', 'fixture@example.invalid', '["site"]', 'fixture', '1', '2026-12-01T00:00:00Z', ?)`
      )
      .bind(hash),
    ...['before', 'after'].map((kind) =>
      db
        .prepare(
          `INSERT INTO story_photos (id, story_id, kind, r2_key, taken_on, created_at)
           VALUES (?1, 's1', ?1, ?2, '2026-12', '2026-12-01T00:00:00Z')`
        )
        .bind(kind, `${kind}.jpg`)
    ),
  ])
  for (const key of PHOTO_KEYS) await media.put(key, 'fixture', { httpMetadata: { contentType: 'image/jpeg' } })
}

async function assertPhotos({ media }, present) {
  for (const key of PHOTO_KEYS) assert.equal((await media.head(key)) !== null, present, key)
}

async function photoRows({ db }) {
  return db.prepare(`SELECT count(*) AS total, count(withdrawn_at) AS withdrawn FROM story_photos`).first()
}

test('withdrawing the whole story erases it and the link reports it removed', async (t) => {
  const f = await fixture(t)
  await seed(f, 'approved')
  await assertPhotos(f, true)

  const response = await f.call(`/api/manage/${TOKEN}`, { body: { action: 'story' } })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).state, 'story_removed')

  const row = await f.db
    .prepare(
      `SELECT s.status, s.story_text, s.display_name, s.photo_key, c.email
       FROM stories s JOIN story_consents c ON c.story_id = s.id`
    )
    .first()
  assert.deepEqual(row, { status: 'withdrawn', story_text: '', display_name: null, photo_key: null, email: null })
  await assertPhotos(f, false)
  assert.deepEqual(await photoRows(f), { total: 2, withdrawn: 2 })

  const after = await f.call(`/api/manage/${TOKEN}`)
  assert.equal(after.status, 200)
  const body = await after.json()
  assert.equal(body.status, 'withdrawn')
  assert.equal(body.story, null)
  assert.equal(body.hasPhotos, false)
  assert.ok(body.storyRemovedOn)
})

test('rejecting a pending pair deletes its photos', async (t) => {
  const f = await fixture(t)
  await seed(f, 'pending')

  const response = await f.call('/api/review/s1', { body: { action: 'reject' }, passphrase: PASSPHRASE })
  assert.equal(response.status, 200)

  const row = await f.db.prepare(`SELECT status, photo_key FROM stories`).first()
  assert.deepEqual(row, { status: 'rejected', photo_key: null })
  await assertPhotos(f, false)
  assert.deepEqual(await photoRows(f), { total: 2, withdrawn: 2 })
})

test('reject leaves an approved story and its photos alone', async (t) => {
  const f = await fixture(t)
  await seed(f, 'approved')

  const response = await f.call('/api/review/s1', { body: { action: 'reject' }, passphrase: PASSPHRASE })
  assert.equal(response.status, 404)

  await assertPhotos(f, true)
  assert.deepEqual(await photoRows(f), { total: 2, withdrawn: 0 })
})

test('media serves an approved photo and 404s a pending one', async (t) => {
  const f = await fixture(t)
  await seed(f, 'pending')
  for (const key of PHOTO_KEYS) assert.equal((await f.call(`/media/${key}`)).status, 404, key)

  await f.db.prepare(`UPDATE stories SET status = 'approved'`).run()
  for (const key of PHOTO_KEYS) assert.equal((await f.call(`/media/${key}`)).status, 200, key)
})

test('five wrong passphrases get 401 and the sixth gets 429', async (t) => {
  const f = await fixture(t)
  // The limit counts in fixed 15 minute windows; do not start one that is about to roll over.
  const windowMs = 15 * 60 * 1000
  const remaining = windowMs - (Date.now() % windowMs)
  if (remaining < 10_000) await sleep(remaining + 100)

  const attempt = async () => (await f.call('/api/review/pending', { passphrase: 'wrong' })).status
  for (let i = 1; i <= 5; i++) assert.equal(await attempt(), 401, `attempt ${i}`)
  assert.equal(await attempt(), 429)
  // Locked means locked: the right passphrase learns nothing either.
  assert.equal((await f.call('/api/review/pending', { passphrase: PASSPHRASE })).status, 429)
})
