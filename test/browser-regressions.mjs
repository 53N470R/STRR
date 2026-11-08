// Optional real-browser regressions; run against the production preview.
import puppeteer from '../audit/perf-tools/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'
import assert from 'node:assert/strict'
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  // Use Brave's normal renderer on macOS; forced SwiftShader can stall live WebGL teardown.
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', ...(process.platform === 'darwin' ? [] : ['--use-angle=swiftshader'])] })
const url = process.env.STRR_TEST_URL || 'http://127.0.0.1:4173/'
const failures = []
async function check(name, run) {
  const context = await browser.createBrowserContext(), page = await context.newPage()
  await page.setViewport({ width: 390, height: 844 })
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }])
  const diagnostics = []
  page.on('console', message => { if (['error', 'warn'].includes(message.type())) diagnostics.push(message.text()) })
  page.on('requestfailed', request => diagnostics.push(`${request.url()}: ${request.failure()?.errorText}`))
  try { await run(page); console.log('PASS', name) }
  catch (error) {
    failures.push(name); console.error('FAIL', name, error.message)
    console.error('Browser diagnostics:', diagnostics.slice(-8))
    console.error('Renderer layout:', await page.evaluate(() => ({ viewport: innerWidth, pageWidth: document.documentElement.scrollWidth,
      logo: document.querySelector('.cio-mark')?.dataset.atlasReady, logoWidth: document.querySelector('.cio-mark')?.clientWidth,
      demo: document.querySelector('.atlas-demo')?.dataset.renderer, canvas: !!document.querySelector('.atlas-stage canvas') })).catch(() => null))
  }
  finally { await context.close() }
}
async function block(page, regex) {
  const blocked = []
  await page.setRequestInterception(true)
  page.on('request', req => {
    if (regex.test(req.url())) { blocked.push(req.url()); return req.abort('failed') }
    req.continue()
  })
  return blocked
}
async function visibleContent(page) {
  await page.$eval('.product', e => e.scrollIntoView({ behavior: 'instant', block: 'center' }))
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.product')).opacity === '1', { timeout: 4000 })
  await page.$eval('.member-slot', e => e.scrollIntoView({ behavior: 'instant', block: 'center' }))
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.member-slot')).opacity === '1', { timeout: 4000 })
}
try {
  await check('hero stays pinned while scrolling without horizontal page overflow', async page => {
    await page.goto(url, { waitUntil: 'networkidle0' })
    await page.waitForSelector('.hero-pause')
    const start = await page.evaluate(() => {
      const section = document.querySelector('.hero-pin').getBoundingClientRect()
      return { scrollY, viewport: innerHeight, target: section.top + scrollY + innerHeight * 1.5 }
    })
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), start.target)
    await page.waitForFunction(target => Math.abs(scrollY - target) <= 1, { timeout: 4000 }, start.target)
    const pinned = await page.evaluate(() => {
      const sticky = document.querySelector('.hero-sticky')
      const box = sticky.getBoundingClientRect()
      const section = document.querySelector('.hero-pin').getBoundingClientRect()
      return { scrollY, top: box.top, inset: parseFloat(getComputedStyle(sticky).top),
        sectionTop: section.top, sectionBottom: section.bottom, stickyBottom: box.bottom }
    })
    assert.ok(pinned.scrollY - start.scrollY > start.viewport, 'The page must actually scroll beyond one viewport')
    assert.ok(pinned.sectionTop <= pinned.inset && pinned.sectionBottom >= pinned.stickyBottom,
      'The scroll must remain inside the hero pinning range')
    assert.ok(Math.abs(pinned.top - pinned.inset) <= 1,
      `Hero top ${pinned.top}px must stay at its computed ${pinned.inset}px inset`)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await page.evaluate(() => scrollTo({ left: 1000, top: scrollY, behavior: 'instant' }))
    assert.equal(await page.evaluate(() => scrollX), 0)
  })
  await check('missing animation engine preserves content and a visible usable menu', async page => {
    const errors = []; page.on('pageerror', error => errors.push(error.message))
    const blocked = await block(page, /\/motionFeatures-[^/]+\.js$/)
    await page.goto(url, { waitUntil: 'networkidle0' }); await visibleContent(page)
    assert.ok(blocked.length > 0, 'The animation-module failure must actually be exercised')
    await page.evaluate(() => document.querySelector('[aria-label="Open menu"]').click())
    await page.waitForFunction(() => document.querySelector('.sheet')?.open && getComputedStyle(document.querySelector('.sheet')).opacity === '1')
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.sheet'))
    assert.deepEqual(errors, [])
  })
  await check('missing main module preserves static content and native navigation', async page => {
    const blocked = await block(page, /\/main-[^/]+\.js$/)
    await page.goto(url, { waitUntil: 'networkidle0' }); await visibleContent(page)
    assert.ok(blocked.length > 0, 'The main-module failure must actually be exercised')
    assert.equal(await page.$eval('.nav-links', e => getComputedStyle(e).display), 'flex')
    assert.ok(await page.$eval('.hero-pin', e => e.offsetHeight < 1200))
  })
  await check('reduced motion changes stop and restart the hero without reload', async page => {
    await page.goto(url, { waitUntil: 'networkidle0' }); await page.waitForSelector('.hero-pause')
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.waitForFunction(() => document.querySelector('.hero-pin').classList.contains('is-static'), { timeout: 4000 })
    assert.equal(await page.$('.hero-pause'), null)
    assert.equal(await page.$eval('.member-slot', e => getComputedStyle(e).transform), 'none')
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }])
    await page.waitForSelector('.hero-pause')
    assert.equal(await page.$eval('.hero-pin', e => e.classList.contains('is-static')), false)
  })
  await check('fresh-page printing reveals content and removes the pinned hero space', async page => {
    await page.goto(url, { waitUntil: 'networkidle0' }); await page.waitForSelector('.hero-pause'); await page.emulateMediaType('print')
    const result = await page.evaluate(() => ({ heroHeight: document.querySelector('.hero-pin').offsetHeight,
      product: getComputedStyle(document.querySelector('.product')).opacity,
      members: [...document.querySelectorAll('.member-slot')].map(e => getComputedStyle(e).opacity) }))
    assert.equal(result.product, '1'); assert.deepEqual(result.members, ['1', '1', '1']); assert.ok(result.heroHeight < 1200)
  })
  await check('orbital logo and software fallback stay bounded at high DPI', async page => {
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
    await page.goto(url, { waitUntil: 'networkidle0' })
    // Finish primary hero initialization before timing the secondary renderer.
    await page.waitForSelector('.hero-pause')
    await page.$eval('.cio-mark', e => e.scrollIntoView({ behavior: 'instant', block: 'center' }))
    await page.waitForFunction(() => ['true', 'false'].includes(document.querySelector('.cio-mark').dataset.atlasReady), { timeout: 5000 })
    const samples = await page.evaluate(async () => {
      const values = []
      for (let i = 0; i < 20; i++) {
        await new Promise(requestAnimationFrame)
        values.push({ width: document.querySelector('.cio-mark').getBoundingClientRect().width,
          overflow: document.documentElement.scrollWidth > innerWidth + 1 })
      }
      return values
    })
    assert.ok(samples.every(sample => sample.width <= 90 && !sample.overflow), 'A logo canvas must never inflate its card or the page')
    await page.focus('.cio-mark'); await page.keyboard.press('Enter')
    assert.equal(await page.$eval('.cio-open', e => e.href), 'https://cio.strr.tech/')
  })
  await check('CIO 3D model reacts to drag and lenses, settles at idle and respects reduced motion', async page => {
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
    const errors = []; page.on('pageerror', error => errors.push(error.message))
    await page.goto(url, { waitUntil: 'networkidle0' })
    // Finish primary hero initialization before timing the secondary renderer.
    await page.waitForSelector('.hero-pause')
    assert.equal(await page.$('.atlas-stage canvas'), null, 'Optional CIO renderer must wait until its card is visible')
    await page.$eval('.atlas-demo', e => e.scrollIntoView({ behavior: 'instant', block: 'center' }))
    await page.waitForFunction(() => document.querySelector('.atlas-demo').dataset.renderer === 'webgl', { timeout: 5000 })
    await page.waitForFunction(() => document.querySelector('.atlas-stage canvas').dataset.orientation)
    const clarity = await page.evaluate(() => {
      const canvas = document.querySelector('.atlas-stage canvas'), box = canvas.getBoundingClientRect()
      return { ratio: canvas.width / box.width, dpr: devicePixelRatio,
        cioHeight: document.querySelector('.cio-project').getBoundingClientRect().height,
        syncHeight: document.querySelector('.sync-project').getBoundingClientRect().height,
        wordmark: document.querySelector('.atlas-wordmark text').textContent }
    })
    assert.ok(clarity.ratio >= Math.min(clarity.dpr, 3) - .02, 'CIO renderer must use the display resolution')
    assert.equal(clarity.wordmark, 'CIO', 'Wordmark must remain native vector text above the renderer')
    assert.ok(clarity.cioHeight / clarity.syncHeight <= 1.2, 'CIO card should be close to the LetItSync card height')
    await page.click('.atlas-controls button:nth-child(2)')
    await page.waitForFunction(() => Number(document.querySelector('.atlas-stage canvas').dataset.signals) > 0, { timeout: 2500 })
    await page.click('.atlas-controls button:nth-child(3)')
    await page.mouse.move(0, 0)
    await page.waitForFunction(() => document.querySelector('.atlas-stage canvas').dataset.phase === 'settled' && document.querySelector('.atlas-stage canvas').dataset.animating === 'false', { timeout: 4000 })
    assert.equal(await page.$eval('.atlas-stage canvas', e => e.dataset.signals), '0', 'Signal travel must finish instead of running in the background')
    await page.hover('.atlas-label[data-node="0"]')
    await page.waitForFunction(() => document.querySelector('.atlas-label[data-node="0"]').dataset.focused === 'true')
    await page.mouse.move(0, 0)
    await page.click('.atlas-controls button:first-child')
    await page.waitForFunction(() => document.querySelector('.atlas-stage canvas').dataset.animating === 'false', { timeout: 4000 })
    const initial = await page.$eval('.atlas-stage canvas', e => e.dataset.orientation)
    const box = await (await page.$('.atlas-stage canvas')).boundingBox()
    await page.mouse.move(box.x + box.width * .75, box.y + box.height * .35)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * .3, box.y + box.height * .6, { steps: 8 })
    await page.mouse.up()
    await page.waitForFunction(initial => document.querySelector('.atlas-stage canvas').dataset.orientation !== initial, { timeout: 3000 }, initial)
    await page.focus('.atlas-controls button:nth-child(3)'); await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('.atlas-stage canvas').dataset.lens === 'markets')
    assert.match(await page.$eval('.atlas-caption', e => e.textContent), /commodities/i)
    await page.mouse.move(0, 0)
    await page.waitForFunction(() => document.querySelector('.atlas-stage canvas').dataset.animating === 'false', { timeout: 4000 })
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.waitForFunction(() => document.querySelector('.atlas-demo').dataset.reduced === 'true', { timeout: 4000 })
    await page.click('.atlas-controls button:first-child')
    await page.waitForFunction(() => document.querySelector('.atlas-stage canvas').dataset.lens === 'capital' && document.querySelector('.atlas-stage canvas').dataset.animating === 'false')
    assert.deepEqual(errors, [])
  })
  await check('missing CIO 3D module retains the diagram, lens controls and project link', async page => {
    const blocked = await block(page, /\/cioAtlasScene-[^/]+\.js$/)
    await page.goto(url, { waitUntil: 'networkidle0' })
    await page.$eval('.atlas-demo', e => e.scrollIntoView({ behavior: 'instant', block: 'center' }))
    await page.waitForFunction(() => document.querySelector('.cio-project').getBoundingClientRect().top < innerHeight)
    await page.click('.atlas-controls button:nth-child(2)')
    assert.ok(blocked.length > 0, 'The optional renderer load failure must actually be exercised')
    await page.waitForFunction(() => document.querySelector('.atlas-demo').dataset.lens === 'sectors', { timeout: 4000 })
    assert.equal(await page.$eval('.atlas-demo', e => e.dataset.lens), 'sectors')
    assert.equal(await page.$eval('.atlas-map', e => getComputedStyle(e).visibility), 'visible')
    assert.equal(await page.$eval('.cio-open', e => e.href), 'https://cio.strr.tech/')
  })

} finally { await browser.close() }
if (failures.length) process.exitCode = 1
