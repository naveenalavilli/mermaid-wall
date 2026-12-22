import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { homedir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer'

const chromePath = process.env.PUPPETEER_EXECUTABLE_PATH || '/snap/bin/chromium'
const baseUrl = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:4173'
const downloadRoot = chromePath.startsWith('/snap/') ? join(homedir(), 'Downloads') : tmpdir()
mkdirSync(downloadRoot, { recursive: true })
const downloads = mkdtempSync(join(downloadRoot, 'mermaid-wall-smoke-'))
const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] })

async function waitForDownload(filename) {
  const path = join(downloads, filename)
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (existsSync(path) && statSync(path).size > 0) return path
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(`Download did not finish: ${filename}`)
}

try {
  const page = await browser.newPage()
  const cdp = await page.createCDPSession()
  await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads })
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 })
  const requests = []
  page.on('request', (request) => requests.push({ url: request.url(), body: request.postData() || '' }))
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#diagram-output svg')
  assert.equal(await page.title(), 'Mermaid Wall — Free Live Mermaid Editor')
  assert.ok(await page.$('.brand-mark svg'))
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

  await page.click('#save-btn')
  assert.ok(await page.$eval('#save-popover', (element) => !element.hidden))
  await page.type('#diagram-name', 'Browser test diagram')
  await page.click('#save-local-btn')
  assert.equal(await page.$eval('#render-status', (element) => element.textContent), 'Saved “Browser test diagram” in this browser')
  const locallySaved = await page.evaluate(() => JSON.parse(localStorage.getItem('mermaid-wall-saved-diagrams-v1') || '[]'))
  assert.equal(locallySaved.length, 1)
  assert.equal(locallySaved[0].name, 'Browser test diagram')
  assert.equal(locallySaved[0].code, savedCode)

  await page.$eval('#editor', (editor) => {
    editor.value = 'flowchart LR\n  Scratch[Unsaved scratch]'
    editor.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await page.waitForFunction(() => document.querySelector('#render-status')?.textContent === 'Rendered')
  await page.click('#saved-btn')
  assert.ok(await page.$eval('#saved-popover', (element) => !element.hidden))
  await page.click('[data-open-diagram]')
  await page.waitForFunction((value) => document.querySelector('#editor')?.value === value, {}, savedCode)

  const updatedCode = 'flowchart LR\n  TestMarker[Updated browser test]:::ui --> API[API]:::api'
  await page.$eval('#editor', (editor, value) => {
    editor.value = value
    editor.dispatchEvent(new Event('input', { bubbles: true }))
  }, updatedCode)
  await page.waitForFunction(() => document.querySelector('#render-status')?.textContent === 'Rendered')
  await page.click('#save-btn')
  assert.equal(await page.$eval('#render-status', (element) => element.textContent), 'Saved “Browser test diagram” in this browser')
  assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem('mermaid-wall-saved-diagrams-v1') || '[]')))[0].code, updatedCode)

  await page.click('#saved-btn')
  await page.click('[data-rename-diagram]')
  assert.ok(await page.$eval('#save-popover', (element) => !element.hidden))
  await page.click('#diagram-name')
  await page.keyboard.down('Control')
  await page.keyboard.press('KeyA')
  await page.keyboard.up('Control')
  await page.type('#diagram-name', 'Renamed browser diagram')
  await page.click('#save-local-btn')
  assert.equal(await page.$eval('#render-status', (element) => element.textContent), 'Renamed to “Renamed browser diagram”')

  await page.click('#saved-btn')
  await page.click('[data-duplicate-diagram]')
  assert.ok(await page.$eval('#save-popover', (element) => !element.hidden))
  await page.click('#diagram-name')
  await page.keyboard.down('Control')
  await page.keyboard.press('KeyA')
  await page.keyboard.up('Control')
  await page.type('#diagram-name', 'Renamed browser diagram copy')
  await page.click('#save-local-btn')
  assert.equal(await page.$eval('#render-status', (element) => element.textContent), 'Duplicated as “Renamed browser diagram copy”')
  assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem('mermaid-wall-saved-diagrams-v1') || '[]'))).length, 2)

  const widthBeforeZoom = await page.$eval('#diagram-output svg', (svg) => svg.getBoundingClientRect().width)
  await page.click('#zoom-in-btn')
  await page.click('#zoom-in-btn')
  const zoomState = await page.evaluate(() => {
    const layer = document.querySelector('#diagram-transform')
    const svg = document.querySelector('#diagram-output svg')
    const rect = svg.getBoundingClientRect()
    return {
      layerTransform: getComputedStyle(layer).transform,
      layerWillChange: getComputedStyle(layer).willChange,
      svgWidth: rect.width,
      svgHeight: rect.height,
      styledWidth: svg.style.width,
      styledHeight: svg.style.height,
    }
  })
  assert.equal(zoomState.layerTransform, 'none')
  assert.equal(zoomState.layerWillChange, 'auto')
  assert.ok(zoomState.svgWidth > widthBeforeZoom * 1.4)
  assert.ok(zoomState.svgHeight > 0)
  assert.match(zoomState.styledWidth, /px$/)
  assert.match(zoomState.styledHeight, /px$/)
  await page.click('#fit-btn')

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

  await page.click('#export-btn')
  await page.click('[data-export="svg"]')
  await page.waitForFunction(() => document.querySelector('#render-status')?.textContent === 'SVG downloaded')
  const svgPath = await waitForDownload('mermaid-wall-diagram.svg')
  assert.ok(readFileSync(svgPath, 'utf8').startsWith('<svg'))
  await page.evaluate(() => {
    const createObjectUrl = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (blob) => {
      if (blob.type === 'image/png') window.__mermaidWallPngBlob = blob
      return createObjectUrl(blob)
    }
  })
  await page.click('#export-btn')
  await page.click('[data-export="png"]')
  await page.waitForFunction(() => document.querySelector('#render-status')?.textContent === 'PNG downloaded' || document.querySelector('#render-status')?.classList.contains('error'))
  assert.equal(await page.$eval('#render-status', (element) => element.textContent), 'PNG downloaded')
  const pngPath = await waitForDownload('mermaid-wall-diagram.png')
  const pngBytes = readFileSync(pngPath)
  assert.deepEqual([...pngBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  const visiblePixelRatio = await page.evaluate(async () => {
    const bitmap = await createImageBitmap(window.__mermaidWallPngBlob)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width; canvas.height = bitmap.height
    const context = canvas.getContext('2d')
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    const background = pixels.slice(0, 3)
    let visible = 0
    for (let index = 0; index < pixels.length; index += 4) {
      if (Math.abs(pixels[index] - background[0]) + Math.abs(pixels[index + 1] - background[1]) + Math.abs(pixels[index + 2] - background[2]) > 30) visible += 1
    }
    return visible / (pixels.length / 4)
  })
  assert.ok(visiblePixelRatio > 0.1, `PNG content is unexpectedly blank (${visiblePixelRatio})`)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#diagram-output svg')
  assert.equal(await page.$eval('#editor', (editor) => editor.value), updatedCode)
  await page.click('#saved-btn')
  assert.equal(await page.$eval('#saved-count', (element) => element.textContent), '2')
  assert.deepEqual(await page.$$eval('.saved-diagram-open strong', (elements) => elements.map((element) => element.textContent)), ['Renamed browser diagram copy', 'Renamed browser diagram'])
  page.once('dialog', (dialog) => void dialog.accept())
  await page.click('[data-delete-diagram]')
  await page.waitForFunction(() => document.querySelector('#saved-count')?.textContent === '1')
  page.once('dialog', (dialog) => void dialog.accept())
  await page.click('[data-delete-diagram]')
  await page.waitForFunction(() => document.querySelector('#saved-count')?.textContent === '0')
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mermaid-wall-saved-diagrams-v1') || '[]')), [])

  const forbidden = requests.filter(({ url }) => !url.startsWith(baseUrl) && !url.startsWith('blob:') && !/^https:\/\/(www\.googletagmanager\.com|www\.google-analytics\.com|region1\.google-analytics\.com|analytics\.google\.com|firebase\.googleapis\.com|firebaseinstallations\.googleapis\.com)/.test(url))
  assert.deepEqual(forbidden, [])
  assert.ok(requests.every(({ body }) => !body.includes('TestMarker') && !body.includes('Browser test') && !body.includes('Browser test diagram')))

  const staticPage = await browser.newPage()
  await staticPage.setJavaScriptEnabled(false)
  await staticPage.goto(`${baseUrl}/examples/sequence-diagram/`, { waitUntil: 'domcontentloaded' })
  assert.ok((await staticPage.$eval('h1', (element) => element.textContent)).includes('Sequence Diagram'))
  assert.ok(await staticPage.$('.product-header .brand .brand-mark svg'))
  assert.equal(await staticPage.$eval('.product-header .brand strong', (element) => element.textContent), 'Mermaid Wall')
  assert.ok(await staticPage.$('.diagram svg'))
  assert.ok((await staticPage.$eval('pre', (element) => element.textContent)).includes('sequenceDiagram'))
  assert.equal((await staticPage.$$('#footer .footer-examples a')).length, 8)
  assert.equal(await staticPage.$eval('#footer .footer-meta span:first-child', (element) => element.textContent?.trim()), 'Built by Naveen Alavilli · @naveenalavilli on GitHub')

  const missingPage = await browser.newPage()
  await missingPage.goto(`${baseUrl}/not-a-real-page`, { waitUntil: 'domcontentloaded' })
  assert.ok((await missingPage.$eval('h1', (element) => element.textContent)).includes('not here'))

  await page.screenshot({ path: join(downloads, 'mermaid-wall.png'), fullPage: true })
  console.log(JSON.stringify({ tests: 53, downloaded: readdirSync(downloads).filter((name) => !name.startsWith('.')), screenshot: join(downloads, 'mermaid-wall.png') }))
} finally {
  await browser.close()
  if (process.env.KEEP_SMOKE_OUTPUT !== 'true') rmSync(downloads, { recursive: true, force: true })
}
