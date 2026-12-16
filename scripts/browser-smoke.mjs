import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer'

const chromePath = process.env.PUPPETEER_EXECUTABLE_PATH || '/snap/bin/chromium'
const baseUrl = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:4173'
const downloads = mkdtempSync(join(tmpdir(), 'mermaid-wall-smoke-'))
const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] })

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 })
  const requests = []
  page.on('request', (request) => requests.push({ url: request.url(), body: request.postData() || '' }))
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#diagram-output svg')
  assert.equal(await page.title(), 'Mermaid Wall — Free Live Mermaid Editor')
  assert.equal(await page.$eval('#render-status', (element) => element.textContent), 'Rendered')
  assert.ok((await page.$$('#colors-popover .color-row')).length === 9)
  const exampleLinks = await page.$$eval('#footer .footer-examples a', (links) => links.map((link) => new URL(link.href).pathname.replace(/\/$/, '')))
  assert.deepEqual(exampleLinks, [
    '/examples/flowchart',
    '/examples/sequence-diagram',
    '/examples/class-diagram',
    '/examples/er-diagram',
    '/examples/state-diagram',
    '/examples/architecture-diagram',
    '/examples/microservices-architecture',
    '/examples/color-coding',
  ])
  assert.equal(await page.$eval('#footer .footer-meta span:first-child', (element) => element.textContent?.trim()), 'Built by Naveen Alavilli · @naveenalavilli on GitHub')

  const lastGood = await page.$eval('#diagram-output', (element) => element.innerHTML)
  await page.$eval('#editor', (editor) => {
    editor.value = 'flowchart LR\n  A[Broken'
    editor.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await page.waitForFunction(() => document.querySelector('#render-status')?.classList.contains('error'))
  assert.equal(await page.$eval('#diagram-output', (element) => element.innerHTML), lastGood)

  const savedCode = 'flowchart LR\n  TestMarker[Browser test]:::ui --> API[API]:::api'
  await page.$eval('#editor', (editor, value) => {
    editor.value = value
    editor.dispatchEvent(new Event('input', { bubbles: true }))
  }, savedCode)
  await page.waitForFunction(() => document.querySelector('#render-status')?.textContent === 'Rendered')
  assert.ok((await page.$eval('#diagram-output', (element) => element.textContent)).includes('Browser test'))

  await page.click('#colors-btn')
  assert.ok(await page.$eval('#colors-popover', (element) => !element.hidden))
  await page.click('#collapse-editor-btn')
  assert.ok(await page.$eval('body', (element) => element.classList.contains('editor-collapsed')))
  await page.click('#reopen-editor-btn')
  assert.ok(await page.$eval('body', (element) => !element.classList.contains('editor-collapsed')))

  const initialTheme = await page.$eval('html', (element) => element.dataset.theme)
  await page.click('#theme-btn')
  await page.waitForFunction((theme) => document.documentElement.dataset.theme !== theme, {}, initialTheme)
  await page.click('#presenter-btn')
  assert.ok(await page.$eval('body', (element) => element.classList.contains('presenter-mode')))
  assert.equal(await page.$eval('#footer', (element) => getComputedStyle(element).display), 'none')
  await page.keyboard.press('Escape')
  assert.ok(await page.$eval('body', (element) => !element.classList.contains('presenter-mode')))

  await page.evaluate(() => {
    window.__mermaidWallDownloads = []
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) window.__mermaidWallDownloads.push(this.download)
    }
  })
  await page.click('#export-btn')
  await page.click('[data-export="svg"]')
  await page.waitForFunction(() => window.__mermaidWallDownloads?.includes('mermaid-wall-diagram.svg'))
  await page.click('#export-btn')
  await page.click('[data-export="png"]')
  await new Promise((resolve) => setTimeout(resolve, 1_500))
  const pngState = await page.evaluate(() => ({ downloads: window.__mermaidWallDownloads, status: document.querySelector('#render-status')?.textContent }))
  assert.ok(pngState.downloads.includes('mermaid-wall-diagram.png'), `PNG export failed: ${pngState.status}`)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#diagram-output svg')
  assert.equal(await page.$eval('#editor', (editor) => editor.value), savedCode)

  const forbidden = requests.filter(({ url }) => !url.startsWith(baseUrl) && !/^https:\/\/(www\.googletagmanager\.com|www\.google-analytics\.com|region1\.google-analytics\.com|analytics\.google\.com|firebase\.googleapis\.com|firebaseinstallations\.googleapis\.com)/.test(url))
  assert.deepEqual(forbidden, [])
  assert.ok(requests.every(({ body }) => !body.includes('TestMarker') && !body.includes('Browser test')))

  const staticPage = await browser.newPage()
  await staticPage.setJavaScriptEnabled(false)
  await staticPage.goto(`${baseUrl}/examples/sequence-diagram/`, { waitUntil: 'domcontentloaded' })
  assert.ok((await staticPage.$eval('h1', (element) => element.textContent)).includes('Sequence Diagram'))
  assert.ok(await staticPage.$('.diagram svg'))
  assert.ok((await staticPage.$eval('pre', (element) => element.textContent)).includes('sequenceDiagram'))

  const missingPage = await browser.newPage()
  await missingPage.goto(`${baseUrl}/not-a-real-page`, { waitUntil: 'domcontentloaded' })
  assert.ok((await missingPage.$eval('h1', (element) => element.textContent)).includes('not here'))

  await page.screenshot({ path: join(downloads, 'mermaid-wall.png'), fullPage: true })
  console.log(JSON.stringify({ tests: 19, downloaded: readdirSync(downloads).filter((name) => !name.endsWith('.png')), screenshot: join(downloads, 'mermaid-wall.png') }))
} finally {
  await browser.close()
  if (process.env.KEEP_SMOKE_OUTPUT !== 'true') rmSync(downloads, { recursive: true, force: true })
}
