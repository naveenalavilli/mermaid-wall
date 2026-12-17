import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const scratch = join(dist, '.example-build')
const examples = JSON.parse(readFileSync(join(root, 'examples', 'examples.json'), 'utf8'))
const mmdc = join(root, 'node_modules', '.bin', 'mmdc')
const canonicalBase = 'https://mermaidwall.web.app'
const chromePath = process.env.PUPPETEER_EXECUTABLE_PATH || ['/snap/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)
const brandIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="4" width="10" height="5" rx="1.5"/><path d="M12 9v3M6.5 12h11M6.5 12v3M17.5 12v3"/><rect x="3" y="15" width="7" height="5" rx="1.5"/><rect x="14" y="15" width="7" height="5" rx="1.5"/></svg>`
const footerExamples = [
  ['flowchart', 'Flowchart'],
  ['sequence-diagram', 'Sequence'],
  ['class-diagram', 'Class'],
  ['er-diagram', 'ER'],
  ['state-diagram', 'State'],
  ['architecture-diagram', 'Architecture'],
  ['microservices-architecture', 'Microservices'],
  ['color-coding', 'Color coding'],
]

const classDefinitions = [
  'classDef ui fill:#D7F0FC,stroke:#0072B2,color:#102A43,stroke-width:2px',
  'classDef api fill:#FFE8B5,stroke:#B76E00,color:#3D2A00,stroke-width:2px',
  'classDef service fill:#CDEFE4,stroke:#007A59,color:#073B2C,stroke-width:2px',
  'classDef data fill:#F3D5E7,stroke:#A23B76,color:#3F1630,stroke-width:2px',
  'classDef queue fill:#FFF8B8,stroke:#9C8E00,color:#332F00,stroke-width:2px',
  'classDef external fill:#FFD9C2,stroke:#B14A00,color:#401B00,stroke-width:2px',
  'classDef security fill:#D6E7F5,stroke:#005A8D,color:#0B2538,stroke-width:3px',
  'classDef legacy fill:#E6E6E6,stroke:#666666,color:#262626,stroke-width:2px,stroke-dasharray:6 4',
  'classDef new fill:#EEE4FF,stroke:#6F42C1,color:#2F1858,stroke-width:4px',
]

const escapeHtml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function withPalette(code) {
  const lines = code.split('\n')
  const index = lines.findIndex((line) => /^\s*(?:flowchart|graph)\b/i.test(line))
  if (index >= 0) lines.splice(index + 1, 0, ...classDefinitions)
  return lines.join('\n')
}

const pageStyles = `
  :root{--bg:#f7f8fa;--panel:#fff;--panel-soft:#f1f4f7;--text:#172033;--muted:#637083;--line:#d8dee8;--line-strong:#b7c1ce;--accent:#0072b2;color:var(--text);background:var(--bg);font:14px/1.45 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}*{box-sizing:border-box}body{margin:0;background:var(--bg)}a{color:inherit}.product-header{display:flex;height:52px;align-items:center;justify-content:space-between;gap:18px;padding:0 15px;border-bottom:1px solid var(--line);background:var(--panel)}.brand{display:inline-flex;align-items:center;gap:9px;text-decoration:none;white-space:nowrap}.brand strong{font-size:14px;letter-spacing:-.01em}.brand-mark{display:inline-grid;width:27px;height:27px;place-items:center;border-radius:8px;color:#fff;background:linear-gradient(145deg,#0072b2,#009e73)}.brand-mark svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.open-editor{padding:8px 11px;border:1px solid var(--line);border-radius:8px;background:var(--panel-soft);font-weight:700;text-decoration:none}.open-editor:hover{border-color:var(--line-strong)}main{max-width:1020px;margin:auto;padding:46px 20px 60px}h1{max-width:780px;margin:0;font-size:clamp(2rem,5vw,3.5rem);line-height:1.08;letter-spacing:-.04em}p{max-width:760px;color:var(--muted);font-size:16px;line-height:1.6}.diagram{margin:34px 0;padding:26px;overflow:auto;border:1px solid var(--line);border-radius:14px;background:var(--panel)}.diagram svg{display:block;max-width:100%;height:auto;margin:auto}.code-head{display:flex;align-items:center;justify-content:space-between}.code-head h2{font-size:1.1rem}button,.cta{padding:10px 14px;border:1px solid var(--line-strong);border-radius:8px;color:var(--text);background:var(--panel);cursor:pointer;text-decoration:none}.cta{display:inline-block;margin:22px 0;color:#fff;border-color:var(--accent);background:var(--accent);font-weight:700}pre{overflow:auto;padding:20px;border-radius:12px;color:#eaf2f8;background:#101720;font:13px/1.65 ui-monospace,monospace}.more{display:flex;flex-wrap:wrap;gap:8px;margin-top:40px}.more a{padding:6px 10px;border-radius:7px;color:#36506a;background:#eaf0f5;text-decoration:none}#footer{display:grid;border-top:1px solid var(--line);color:var(--muted);background:var(--panel);font-size:11px;white-space:nowrap}#footer a{color:var(--text);text-decoration:none}#footer a:hover{text-decoration:underline}.footer-examples,.footer-meta{display:flex;min-width:0;min-height:25px;align-items:center;justify-content:center;gap:14px;padding:3px 14px}.footer-examples{overflow-x:auto;border-bottom:1px solid var(--line);scrollbar-width:thin}.footer-examples strong{color:var(--text)}.footer-meta{gap:18px}@media(max-width:900px){.footer-examples,.footer-meta{justify-content:flex-start}}@media(max-width:620px){.footer-meta span:last-child{display:none}}@media(prefers-color-scheme:dark){:root{--bg:#0f141d;--panel:#151c27;--panel-soft:#1d2634;--text:#eef3f8;--muted:#9aa8b8;--line:#2b3747;--line-strong:#445269;--accent:#56b4e9}.more a{color:#d8e4ef;background:#1d2634}}`

function renderPage(example, svg) {
  const links = examples.filter(({ slug }) => slug !== example.slug).map(({ slug, title }) => `<a href="/examples/${slug}">${escapeHtml(title.replace('Mermaid ', ''))}</a>`).join('')
  const footerLinks = footerExamples.map(([slug, label]) => `<a href="/examples/${slug}">${label}</a>`).join('')
  const title = `${example.title} | Mermaid Wall`
  const description = example.description.slice(0, 154)
  const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${canonicalBase}/examples/${example.slug}">
<meta property="og:type" content="article"><meta property="og:title" content="${escapeHtml(example.title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${canonicalBase}/examples/${example.slug}"><meta property="og:image" content="${canonicalBase}/og-preview.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><style>${pageStyles}</style><script src="/example-page.js" defer></script></head>
<body><header class="product-header"><a class="brand" href="/" aria-label="Mermaid Wall home"><span class="brand-mark">${brandIcon}</span><strong>Mermaid Wall</strong></a><a class="open-editor" href="/">Open editor</a></header>
<main><h1>${escapeHtml(example.title)}</h1><p>${escapeHtml(example.description)}</p>
<a class="cta" href="/?example=${example.slug}">Open in Mermaid Wall</a>
<figure class="diagram" role="img" aria-label="${escapeHtml(example.alt)}">${svg}</figure>
<section><div class="code-head"><h2>Mermaid code</h2><button data-copy="example-code">Copy code</button></div><pre><code id="example-code">${escapeHtml(example.code)}</code></pre></section>
<nav class="more" aria-label="More Mermaid examples">${links}</nav></main>
<footer>Built by <a href="https://github.com/naveenalavelli" target="_blank" rel="noopener">Naveen Alavelli · GitHub</a> · Your diagram code stays in your browser.</footer></body></html>`
  return page.replace(/<footer>.*?<\/footer>/, `<footer id="footer"><nav class="footer-examples" aria-label="Mermaid diagram examples"><strong>Examples</strong>${footerLinks}</nav><div class="footer-meta"><span>Built by Naveen Alavilli · <a href="https://github.com/naveenalavilli" target="_blank" rel="noopener">@naveenalavilli on GitHub</a></span><span>Anonymous usage stats only. Your diagrams never leave your browser.</span></div></footer>`)
}

mkdirSync(scratch, { recursive: true })
const puppeteerConfig = join(scratch, 'puppeteer-config.json')
writeFileSync(puppeteerConfig, JSON.stringify({ ...(chromePath ? { executablePath: chromePath } : {}), args: ['--no-sandbox', '--disable-setuid-sandbox'] }))
for (const example of examples) {
  const input = join(scratch, `${example.slug}.mmd`)
  const output = join(scratch, `${example.slug}.svg`)
  writeFileSync(input, withPalette(example.code))
  execFileSync(mmdc, ['-i', input, '-o', output, '-c', join(root, 'scripts', 'mermaid-config.json'), '-p', puppeteerConfig, '-b', 'transparent'], { stdio: 'pipe' })
  const svg = readFileSync(output, 'utf8').replace(/<\?xml[^>]*>/, '').replace(/<!DOCTYPE[^>]*>/, '')
  const pageDir = join(dist, 'examples', example.slug)
  mkdirSync(pageDir, { recursive: true })
  writeFileSync(join(pageDir, 'index.html'), renderPage(example, svg))
}

const urls = ['', ...examples.map(({ slug }) => `/examples/${slug}`)]
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((path) => `  <url><loc>${canonicalBase}${path || '/'}</loc><lastmod>2026-12-16</lastmod></url>`).join('\n')}\n</urlset>\n`)
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${canonicalBase}/sitemap.xml\n`)
rmSync(scratch, { recursive: true, force: true })
console.log(`Generated ${examples.length} static Mermaid example pages.`)
