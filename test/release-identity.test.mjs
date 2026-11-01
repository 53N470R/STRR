import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { sourceRevision, sourceFingerprint, releaseIdentity } from '../scripts/release-identity.mjs'

const revision = 'a'.repeat(40)
test('release identity accepts only exact commit IDs and does not fabricate a local commit', () => {
  assert.equal(sourceRevision({ WORKERS_CI_COMMIT_SHA: revision }, () => { throw new Error('No git') }), revision)
  assert.equal(sourceRevision({ GITHUB_SHA: revision }, () => ''), revision)
  assert.equal(sourceRevision({}, () => ''), null)
  assert.throws(() => sourceRevision({ STRR_SOURCE_COMMIT: '<unsafe>' }, () => ''), /Invalid/)
})
test('source fingerprints are order independent and change with file contents or paths', () => {
  const files = [['src/a.js', Buffer.from('hello')], ['public/icon.svg', Buffer.from('icon')]]
  assert.equal(sourceFingerprint(files), sourceFingerprint([...files].reverse()))
  assert.notEqual(sourceFingerprint(files), sourceFingerprint([['src/a.js', Buffer.from('other')], files[1]]))
  assert.notEqual(sourceFingerprint(files), sourceFingerprint([['src/b.js', files[0][1]], files[1]]))
})
test('built identity matches the actual source inputs and is discoverable without executing JavaScript', async () => {
  const identity = JSON.parse(await readFile('dist/release.json', 'utf8'))
  assert.deepEqual(identity, await releaseIdentity())
  const html = await readFile('dist/index.html', 'utf8')
  assert.ok(html.includes(`name="source-fingerprint" content="${identity.sourceFingerprint}"`))
  assert.equal(html.includes('name="source-revision"'), !!identity.sourceRevision)
  assert.match(await readFile('dist/_headers', 'utf8'), /\/release\.json\s+Cache-Control: no-store/)
})
