import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(path, 'utf8')

test('initial HTML includes the original main content and crawlable links', () => {
  const html = read('dist/index.html')
  for (const text of ['id="hero-title"', 'id="about"', 'id="projects"', 'id="team"', 'Rooms with short codes', 'Jayesh', 'Manas', 'Kushal', 'href="/privacy"', 'href="/terms"']) assert.ok(html.includes(text), `Not prerendered: ${text}`)
  assert.equal((html.match(/<h1\b/g) || []).length, 1)
})

test('About content and organization metadata include the supplied founding date', () => {
  const html = read('dist/index.html')
  const about = html.match(/<section id="about"[^>]*>[\s\S]*?<\/section>/)?.[0]
  assert.ok(about, 'About section must be prerendered')
  const text = about.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
  assert.ok(text.includes('Founded on 22 September 2026, STRR is an independent technology venture'))
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
  const organization = schema['@graph'].find(item => item['@type'] === 'Organization')
  assert.equal(organization.foundingDate, '2026-09-22')
})

test('canonicals and sitemap agree with Cloudflare extensionless routes', () => {
  const sitemap = read('dist/sitemap.xml')
  for (const [file, url] of [['index.html', 'https://strr.tech/'], ['privacy.html', 'https://strr.tech/privacy'], ['terms.html', 'https://strr.tech/terms']]) {
    const html = read('dist/' + file)
    assert.ok(html.includes(`rel="canonical" href="${url}"`))
    assert.ok(sitemap.includes(`<loc>${url}</loc>`))
    assert.ok(!/<meta[^>]+name="robots"[^>]+noindex/.test(html))
  }
  assert.ok(!sitemap.includes('<lastmod>'), 'Do not invent content modification dates')
  assert.ok(read('dist/robots.txt').includes('Sitemap: https://strr.tech/sitemap.xml'))
})

test('structured data describes existing organization, website and project without fabricated reviews', () => {
  const html = read('dist/index.html')
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  assert.equal(scripts.length, 1)
  const graph = JSON.parse(scripts[0][1])
  assert.equal(graph['@context'], 'https://schema.org')
  assert.deepEqual(graph['@graph'].map(item => item['@type']), ['Organization', 'WebSite', 'WebApplication'])
  assert.equal(graph['@graph'][2].url, 'https://letitsync.strr.tech')
  assert.ok(!/aggregateRating|review|offers/.test(scripts[0][1]))
})
