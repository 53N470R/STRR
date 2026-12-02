import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(path, 'utf8')

test('the prerendered synchronization example supplies the same initial offsets it displays', () => {
  const html = read('dist/index.html')
  const figure = html.match(/<figure class="sd"[^>]*>[\s\S]*?<\/figure>/)?.[0]
  const seed = figure?.match(/data-sync-drifts="([^"]+)"/)?.[1]
  assert.ok(seed, 'Initial offsets must survive hydration without replacing the page')
  const offsets = seed.split(',').map(Number)
  assert.equal(offsets.length, 3)
  assert.ok(offsets.every(value => Number.isFinite(value) && Math.abs(value) >= 5 && Math.abs(value) <= 950 && value % 5 === 0))
  const displayed = [...figure.matchAll(/class="mono sd-ms">([+-]?\d+) ms</g)].map(match => Number(match[1]))
  assert.deepEqual(displayed, offsets)
})

test('initial HTML includes the original main content and crawlable links', () => {
  const html = read('dist/index.html')
  for (const text of ['id="hero-title"', 'id="about"', 'id="projects"', 'id="team"', 'CIO Atlas', 'Jayesh', 'Manas', 'Kushal', 'href="/privacy"', 'href="/terms"']) assert.ok(html.includes(text), `Not prerendered: ${text}`)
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
  assert.deepEqual(graph['@graph'].map(item => item['@type']), ['Organization', 'WebSite', 'WebPage', 'WebApplication'])
  assert.equal(graph['@graph'][3].url, 'https://letitsync.strr.tech')
  const ids = new Set(graph['@graph'].map(item => item['@id']))
  for (const reference of [graph['@graph'][2].isPartOf, ...graph['@graph'][2].about]) assert.ok(ids.has(reference['@id']), 'Structured data reference must resolve')
  assert.ok(!/aggregateRating|review|offers/.test(scripts[0][1]))
})

test('brand identity and product attribution agree across the title, social metadata and entity graph', () => {
  const html = read('dist/index.html')
  const title = html.match(/<title>([^<]+)<\/title>/)[1]
  assert.match(title, /STRR.*[Ss]oftware/)
  for (const key of ['og:title', 'twitter:title']) {
    const meta = html.match(new RegExp(`<meta[^>]+(?:property|name)="${key}"[^>]+content="([^"]+)"`))
    assert.equal(meta?.[1], title, `${key} must use the same brand title`)
  }
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
  const website = graph.find(node => node['@type'] === 'WebSite')
  const page = graph.find(node => node['@type'] === 'WebPage')
  const organization = graph.find(node => node['@type'] === 'Organization')
  const app = graph.find(node => node['@type'] === 'WebApplication')
  assert.equal(website.name, 'STRR')
  assert.ok([website.alternateName].flat().includes('STRR.tech'))
  assert.ok([website.alternateName].flat().includes('strr.tech'))
  assert.equal(page.name, title)
  assert.equal(page.publisher['@id'], organization['@id'])
  assert.equal(app.creator['@id'], organization['@id'])
  assert.equal(page.mainEntity['@id'], organization['@id'])
  assert.match(organization.description, /independent/i)
  assert.ok(!organization.legalName && !organization.address && !organization.taxID && !organization.sameAs)
  assert.match(html, /href="https:\/\/letitsync\.strr\.tech"/)
})

test('project cards keep the sync illustration, remove the retired phone/features, and explain CIO Atlas', () => {
  const projects = read('dist/index.html').match(/<section id="projects"[^>]*>[\s\S]*?<\/section>/)?.[0]
  assert.ok(projects, 'Projects must be rendered before JavaScript loads')
  for (const removed of ['Rooms with short codes', 'One shared queue', 'Tuning per device', 'Installs like an app', 'phone-screen', 'letitsync-light.webp', 'letitsync-dark.webp']) {
    assert.ok(!projects.includes(removed), `Retired project content remains: ${removed}`)
  }
  assert.equal((projects.match(/class="sd-row"/g) || []).length, 3)
  assert.ok(projects.includes('loki-logo') && projects.includes('aria-label="Loki holding branching timelines"') && projects.includes('Open LetItSync'))
  for (const visible of ['CIO is live', 'Institutional capital', 'Strategic sectors', 'Global markets', 'Explore CIO Atlas', 'Select a lens to explore']) {
    assert.ok(projects.includes(visible), `Missing CIO card content: ${visible}`)
  }
  assert.ok(!projects.includes('cio is live'))
  assert.match(projects, /href="https:\/\/cio\.strr\.tech" target="_blank" rel="noopener noreferrer"/)
})
