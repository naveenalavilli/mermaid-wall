import './style.css'
import mermaid from 'mermaid'
import { initializeAnalytics, track } from './analytics'
import { DEFAULT_DIAGRAM, EXAMPLE_CODES } from './examples'
import { deleteSavedDiagram, duplicateSavedDiagram, normalizeDiagramName, readSavedDiagrams, renameSavedDiagram, saveNamedDiagram, updateSavedDiagram, type BrowserStorage, type SavedDiagram } from './localDiagrams'
import { ARCHITECTURE_PALETTE, friendlyRenderError, prepareDiagram } from './palette'

type Theme = 'light' | 'dark'

const storage = {
  get(key: string): string | null { try { return localStorage.getItem(key) } catch { return null } },
  set(key: string, value: string): void { try { localStorage.setItem(key, value) } catch { /* blocked storage is non-fatal */ } },
}

const path = window.location.pathname
const brandIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="4" width="10" height="5" rx="1.5"/><path d="M12 9v3M6.5 12h11M6.5 12v3M17.5 12v3"/><rect x="3" y="15" width="7" height="5" rx="1.5"/><rect x="14" y="15" width="7" height="5" rx="1.5"/></svg>`
if (path !== '/' && path !== '/index.html') {
  document.querySelector<HTMLDivElement>('#app')!.innerHTML = `<main class="not-found"><div class="brand-mark">${brandIcon}</div><h1>That diagram is not here.</h1><p>The link may be old or mistyped.</p><a href="/">Open Mermaid Wall</a></main>`
} else {

const icon = (paths: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`
const icons = {
  fit: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  minus: icon('<path d="M5 12h14"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  palette: icon('<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="8" cy="14" r="1"/><path d="M15 15h.01"/>'),
  present: icon('<path d="M4 5h16v11H4zM9 20l3-4 3 4"/>'),
  save: icon('<path d="M5 4h12l2 2v14H5zM8 4v6h8V4M8 20v-6h8v6"/>'),
  folder: icon('<path d="M3 6h7l2 2h9v11H3z"/>'),
  export: icon('<path d="M12 3v12M7 8l5-5 5 5M5 15v5h14v-5"/>'),
  theme: icon('<path d="M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5z"/>'),
  help: icon('<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 1 1 3.5 2.1c-.8.5-1.2.9-1.2 1.9M12 17h.01"/>'),
  collapse: icon('<path d="M15 5l-7 7 7 7"/>'),
  rename: icon('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>'),
  duplicate: icon('<rect x="8" y="8" width="11" height="11" rx="1.5"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'),
  trash: icon('<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/>'),
}

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="wall-shell">
    <header id="toolbar" class="toolbar">
      <a class="brand" href="/" aria-label="Mermaid Wall home"><span class="brand-mark">${brandIcon}</span><strong>Mermaid Wall</strong></a>
      <div class="toolbar-actions" role="toolbar" aria-label="Diagram controls">
        <button id="fit-btn" class="icon-btn" aria-label="Fit diagram to screen" title="Fit to screen (0)">${icons.fit}</button>
        <button id="zoom-out-btn" class="icon-btn" aria-label="Zoom out" title="Zoom out (-)">${icons.minus}</button>
        <button id="zoom-in-btn" class="icon-btn" aria-label="Zoom in" title="Zoom in (+)">${icons.plus}</button>
        <span class="toolbar-divider"></span>
        <button id="colors-btn" class="icon-btn labeled" aria-label="Show architecture colors" title="Architecture colors">${icons.palette}<span>Colors</span></button>
        <button id="presenter-btn" class="icon-btn labeled" aria-label="Open presenter mode" title="Presenter mode (P)">${icons.present}<span>Present</span></button>
        <button id="save-btn" class="icon-btn labeled" aria-label="Save current diagram in this browser" title="Save current diagram (Ctrl+S)">${icons.save}<span>Save</span></button>
        <button id="saved-btn" class="icon-btn labeled" aria-label="Open saved diagrams" title="Open saved diagrams">${icons.folder}<span>Saved</span></button>
        <button id="export-btn" class="icon-btn labeled" aria-label="Export diagram" title="Export diagram">${icons.export}<span>Export</span></button>
        <button id="theme-btn" class="icon-btn" aria-label="Toggle light or dark theme" title="Toggle theme">${icons.theme}</button>
        <button id="help-btn" class="icon-btn" aria-label="Open help" title="Help (?)">${icons.help}</button>
      </div>
      <div id="colors-popover" class="popover colors-popover" hidden></div>
      <div id="save-popover" class="popover save-popover" hidden>
        <div class="save-form">
          <label id="diagram-name-label" for="diagram-name">Diagram name</label>
          <div class="save-row">
            <input id="diagram-name" maxlength="80" placeholder="System architecture" autocomplete="off">
            <button id="save-local-btn" class="primary-btn" type="button">Save locally</button>
          </div>
          <small>Saved only in this browser. Clearing browser data removes saved diagrams.</small>
        </div>
      </div>
      <div id="saved-popover" class="popover saved-popover" hidden>
        <div class="saved-heading"><strong>Saved diagrams</strong><span id="saved-count"></span></div>
        <div id="saved-diagrams-list" class="saved-diagrams-list"></div>
      </div>
      <div id="export-popover" class="popover export-popover" hidden>
        <button data-export="png">Download PNG <small>2×</small></button>
        <button data-export="svg">Download SVG</button>
        <button data-export="clipboard">Copy PNG</button>
      </div>
    </header>
    <main class="workspace">
      <aside id="editor-panel" class="editor-panel" aria-label="Mermaid code panel">
        <div class="editor-head"><span>Mermaid code</span><button id="collapse-editor-btn" class="icon-btn small" aria-label="Collapse editor" title="Collapse editor (Ctrl+B)">${icons.collapse}</button></div>
        <textarea id="editor" aria-label="Mermaid code editor" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
        <div id="render-status" class="status" role="status" aria-live="polite">Rendered</div>
      </aside>
      <button id="reopen-editor-btn" aria-label="Reopen editor" title="Open editor (Ctrl+B)" hidden>Code</button>
      <div id="editor-resizer" role="separator" aria-label="Resize editor" aria-orientation="vertical" tabindex="0"></div>
      <section id="diagram-canvas" class="diagram-canvas" aria-label="Rendered Mermaid diagram">
        <div id="diagram-transform" class="diagram-transform"><div id="diagram-output"></div></div>
        <div class="canvas-hint">Drag to pan · Wheel to zoom</div>
      </section>
    </main>
  </div>
  <dialog id="help-dialog" class="modal">
    <div class="modal-head"><div><small>Quick guide</small><h2>Draw, color, present.</h2></div><button class="icon-btn" data-close-dialog aria-label="Close help">×</button></div>
    <pre><code>flowchart LR
  A[Web]:::ui --> B[API]:::api
  B --> C[(Database)]:::data</code></pre>
    <h3>Architecture colors</h3><div id="help-colors" class="help-colors"></div>
    <h3>Shortcuts</h3><div class="shortcut-grid"><span><kbd>Ctrl</kbd> + <kbd>S</kbd> Save</span><span><kbd>Ctrl</kbd> + <kbd>B</kbd> Editor</span><span><kbd>0</kbd> Fit</span><span><kbd>+</kbd> / <kbd>−</kbd> Zoom</span><span><kbd>P</kbd> Present</span><span><kbd>Esc</kbd> Exit</span></div>
  </dialog>`

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector)
  if (!found) throw new Error(`Missing element: ${selector}`)
  return found
}

const editor = element<HTMLTextAreaElement>('#editor')
const canvas = element<HTMLElement>('#diagram-canvas')
const transformLayer = element<HTMLElement>('#diagram-transform')
const output = element<HTMLElement>('#diagram-output')
const status = element<HTMLElement>('#render-status')
const editorPanel = element<HTMLElement>('#editor-panel')
const resizer = element<HTMLElement>('#editor-resizer')
const reopenEditor = element<HTMLButtonElement>('#reopen-editor-btn')
const colorsPopover = element<HTMLElement>('#colors-popover')
const savePopover = element<HTMLElement>('#save-popover')
const savedPopover = element<HTMLElement>('#saved-popover')
const exportPopover = element<HTMLElement>('#export-popover')
const diagramName = element<HTMLInputElement>('#diagram-name')
const diagramNameLabel = element<HTMLElement>('#diagram-name-label')
const saveLocalButton = element<HTMLButtonElement>('#save-local-btn')
const savedList = element<HTMLElement>('#saved-diagrams-list')
const savedCount = element<HTMLElement>('#saved-count')
const helpDialog = element<HTMLDialogElement>('#help-dialog')

const browserStorage: BrowserStorage = {
  getItem(key: string): string | null { return localStorage.getItem(key) },
  setItem(key: string, value: string): void { localStorage.setItem(key, value) },
}

let theme: Theme = (storage.get('mermaid-wall-theme') as Theme | null) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
let scale = 1
let translateX = 0
let translateY = 0
let manualTransform = false
let renderTimer = 0
let renderSequence = 0
let lastGoodSvg = ''
let lastRenderAnalyticsAt = 0
let dragging = false
let dragStart = { x: 0, y: 0, tx: 0, ty: 0 }
let savedDiagrams: SavedDiagram[] = readSavedDiagrams(browserStorage)
let activeDiagramId = storage.get('mermaid-wall-active-diagram')
let nameAction: 'save' | 'rename' | 'duplicate' = 'save'
let nameActionDiagramId: string | null = null

const selectedExample = new URLSearchParams(location.search).get('example')
editor.value = (selectedExample && EXAMPLE_CODES[selectedExample]) || storage.get('mermaid-wall-code') || DEFAULT_DIAGRAM
if (selectedExample) {
  activeDiagramId = null
  storage.set('mermaid-wall-active-diagram', '')
} else {
  diagramName.value = savedDiagrams.find((diagram) => diagram.id === activeDiagramId)?.name ?? ''
}
const storedWidth = Number(storage.get('mermaid-wall-editor-width'))
if (storedWidth >= 280) document.documentElement.style.setProperty('--editor-width', `${storedWidth}px`)

function setTheme(next: Theme, report = false): void {
  theme = next
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  storage.set('mermaid-wall-theme', theme)
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: theme === 'dark' ? 'dark' : 'default', fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif', flowchart: { htmlLabels: false, curve: 'basis' } })
  if (report) track('theme_changed', { theme })
}

setTheme(theme)

function setStatus(message: string, error = false): void {
  status.textContent = message
  status.classList.toggle('error', error)
  editorPanel.classList.toggle('has-error', error)
}

function applyTransform(): void {
  const svg = output.querySelector<SVGSVGElement>('svg')
  transformLayer.style.left = `${translateX}px`
  transformLayer.style.top = `${translateY}px`
  if (!svg) return
  const viewBox = svg.viewBox.baseVal
  const width = viewBox.width || 800
  const height = viewBox.height || 600
  // Resize the SVG viewport itself instead of scaling a composited HTML layer.
  // Browsers can cache a transformed layer as a bitmap, which makes Mermaid
  // text and shapes visibly soft when users zoom in during a presentation.
  svg.style.width = `${width * scale}px`
  svg.style.height = `${height * scale}px`
}

function fitDiagram(): void {
  const svg = output.querySelector<SVGSVGElement>('svg')
  if (!svg) return
  const viewBox = svg.viewBox.baseVal
  const width = viewBox.width || svg.getBoundingClientRect().width || 800
  const height = viewBox.height || svg.getBoundingClientRect().height || 600
  const availableWidth = Math.max(100, canvas.clientWidth - 80)
  const availableHeight = Math.max(100, canvas.clientHeight - 80)
  scale = Math.min(2, availableWidth / width, availableHeight / height)
  translateX = (canvas.clientWidth - width * scale) / 2
  translateY = (canvas.clientHeight - height * scale) / 2
  manualTransform = false
  applyTransform()
}

function zoom(factor: number, centerX = canvas.clientWidth / 2, centerY = canvas.clientHeight / 2): void {
  const nextScale = Math.min(6, Math.max(0.12, scale * factor))
  const diagramX = (centerX - translateX) / scale
  const diagramY = (centerY - translateY) / scale
  translateX = centerX - diagramX * nextScale
  translateY = centerY - diagramY * nextScale
  scale = nextScale
  manualTransform = true
  applyTransform()
}

async function renderDiagram(): Promise<void> {
  const source = editor.value
  const currentSequence = ++renderSequence
  const prepared = prepareDiagram(source)
  try {
    const { svg } = await mermaid.render(`mermaid-wall-${currentSequence}`, prepared.code)
    if (currentSequence !== renderSequence) return
    lastGoodSvg = svg
    output.innerHTML = svg
    const svgElement = output.querySelector('svg')
    svgElement?.setAttribute('role', 'img')
    svgElement?.setAttribute('aria-label', `${prepared.diagramType} diagram rendered from the editor`)
    setStatus('Rendered')
    requestAnimationFrame(manualTransform ? applyTransform : fitDiagram)
    const now = Date.now()
    if (now - lastRenderAnalyticsAt > 4_000) {
      lastRenderAnalyticsAt = now
      track('diagram_rendered', { diagram_type: prepared.diagramType })
      prepared.usedClasses.forEach((color_class) => track('color_class_used', { color_class }))
    }
  } catch (error) {
    if (currentSequence !== renderSequence) return
    setStatus(friendlyRenderError(error, prepared.injectedLineCount), true)
    if (lastGoodSvg && !output.querySelector('svg')) output.innerHTML = lastGoodSvg
    track('render_error', { diagram_type: prepared.diagramType })
    document.querySelectorAll('[id^="dmermaid-"]').forEach((node) => node.remove())
  }
}

function queueRender(): void {
  window.clearTimeout(renderTimer)
  renderTimer = window.setTimeout(renderDiagram, 300)
}

editor.addEventListener('input', () => { storage.set('mermaid-wall-code', editor.value); queueRender() })
element<HTMLButtonElement>('#fit-btn').addEventListener('click', fitDiagram)
element<HTMLButtonElement>('#zoom-in-btn').addEventListener('click', () => zoom(1.2))
element<HTMLButtonElement>('#zoom-out-btn').addEventListener('click', () => zoom(1 / 1.2))
element<HTMLButtonElement>('#theme-btn').addEventListener('click', () => { setTheme(theme === 'dark' ? 'light' : 'dark', true); manualTransform = false; void renderDiagram() })

function toggleEditor(force?: boolean): void {
  const shouldCollapse = force ?? !document.body.classList.contains('editor-collapsed')
  document.body.classList.toggle('editor-collapsed', shouldCollapse)
  reopenEditor.hidden = !shouldCollapse
  element<HTMLButtonElement>('#collapse-editor-btn').setAttribute('aria-expanded', String(!shouldCollapse))
  if (shouldCollapse) track('editor_collapsed')
  requestAnimationFrame(fitDiagram)
}

element<HTMLButtonElement>('#collapse-editor-btn').addEventListener('click', () => toggleEditor(true))
reopenEditor.addEventListener('click', () => toggleEditor(false))

function setPresenter(enabled: boolean): void {
  document.body.classList.toggle('presenter-mode', enabled)
  if (enabled) track('presenter_opened')
  requestAnimationFrame(fitDiagram)
}

element<HTMLButtonElement>('#presenter-btn').addEventListener('click', () => setPresenter(true))

function togglePopover(target: HTMLElement): void {
  const show = target.hidden
  colorsPopover.hidden = true
  savePopover.hidden = true
  savedPopover.hidden = true
  exportPopover.hidden = true
  target.hidden = !show
}

function formatSavedDate(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(timestamp)
}

function renderSavedDiagrams(): void {
  savedDiagrams = readSavedDiagrams(browserStorage)
  savedCount.textContent = String(savedDiagrams.length)
  savedList.replaceChildren()

  if (savedDiagrams.length === 0) {
    const empty = document.createElement('p')
    empty.className = 'empty-saved'
    empty.textContent = 'No saved diagrams yet.'
    savedList.append(empty)
    return
  }

  savedDiagrams.forEach((diagram) => {
    const row = document.createElement('div')
    row.className = 'saved-diagram-row'
    if (diagram.id === activeDiagramId) row.classList.add('active')

    const open = document.createElement('button')
    open.type = 'button'
    open.className = 'saved-diagram-open'
    open.dataset.openDiagram = diagram.id
    open.title = `Open ${diagram.name}`
    const name = document.createElement('strong')
    name.textContent = diagram.name
    const date = document.createElement('small')
    date.textContent = `Updated ${formatSavedDate(diagram.updatedAt)}`
    open.append(name, date)

    const actions = document.createElement('div')
    actions.className = 'saved-diagram-actions'
    const actionButton = (action: 'rename' | 'duplicate' | 'delete', label: string, iconMarkup: string): HTMLButtonElement => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = `saved-diagram-${action} icon-btn small`
      button.dataset[`${action}Diagram`] = diagram.id
      button.title = `${label} ${diagram.name}`
      button.setAttribute('aria-label', `${label} ${diagram.name}`)
      button.innerHTML = iconMarkup
      return button
    }
    actions.append(
      actionButton('rename', 'Rename', icons.rename),
      actionButton('duplicate', 'Duplicate', icons.duplicate),
      actionButton('delete', 'Delete', icons.trash),
    )
    row.append(open, actions)
    savedList.append(row)
  })
}

function openNamePopover(action: 'save' | 'rename' | 'duplicate', diagram?: SavedDiagram): void {
  nameAction = action
  nameActionDiagramId = diagram?.id ?? null
  diagramNameLabel.textContent = action === 'rename' ? 'Rename diagram' : action === 'duplicate' ? 'Name the copy' : 'Diagram name'
  saveLocalButton.textContent = action === 'rename' ? 'Rename' : action === 'duplicate' ? 'Duplicate' : 'Save locally'
  diagramName.value = action === 'duplicate' && diagram ? `${diagram.name} copy` : diagram?.name ?? ''
  togglePopover(savePopover)
  if (!savePopover.hidden) {
    requestAnimationFrame(() => { diagramName.focus(); diagramName.select() })
  }
}

function openSavedPopover(): void {
  togglePopover(savedPopover)
  if (!savedPopover.hidden) {
    renderSavedDiagrams()
    requestAnimationFrame(() => savedList.querySelector<HTMLButtonElement>('[data-open-diagram]')?.focus())
  }
}

function setActiveDiagram(saved: SavedDiagram): void {
  activeDiagramId = saved.id
  storage.set('mermaid-wall-active-diagram', saved.id)
}

function saveCurrentDiagram(): void {
  if (!activeDiagramId) {
    openNamePopover('save')
    return
  }

  const saved = updateSavedDiagram(browserStorage, activeDiagramId, editor.value)
  if (!saved) {
    activeDiagramId = null
    storage.set('mermaid-wall-active-diagram', '')
    openNamePopover('save')
    return
  }

  renderSavedDiagrams()
  setStatus(`Saved “${saved.name}” in this browser`)
}

function submitNameAction(): void {
  const name = normalizeDiagramName(diagramName.value)
  if (!name) {
    setStatus('Name your diagram before saving.', true)
    diagramName.focus()
    return
  }

  const nameIsTaken = savedDiagrams.some((diagram) => diagram.id !== nameActionDiagramId && diagram.name.toLocaleLowerCase() === name.toLocaleLowerCase())
  if (nameIsTaken) {
    setStatus('A saved diagram already uses that name.', true)
    diagramName.focus()
    return
  }

  let saved: SavedDiagram | null = null
  if (nameAction === 'save') saved = saveNamedDiagram(browserStorage, name, editor.value)
  if (nameAction === 'rename' && nameActionDiagramId) saved = renameSavedDiagram(browserStorage, nameActionDiagramId, name)
  if (nameAction === 'duplicate' && nameActionDiagramId) saved = duplicateSavedDiagram(browserStorage, nameActionDiagramId, name)
  if (!saved) {
    setStatus('Browser storage is unavailable or full.', true)
    return
  }

  if (nameAction === 'save' || nameAction === 'duplicate') {
    setActiveDiagram(saved)
    editor.value = saved.code
    storage.set('mermaid-wall-code', saved.code)
    manualTransform = false
    queueRender()
  }
  renderSavedDiagrams()
  savePopover.hidden = true
  if (nameAction === 'rename') setStatus(`Renamed to “${saved.name}”`)
  else if (nameAction === 'duplicate') setStatus(`Duplicated as “${saved.name}”`)
  else setStatus(`Saved “${saved.name}” in this browser`)
}

colorsPopover.innerHTML = ARCHITECTURE_PALETTE.map((item) => `<button class="color-row" data-snippet="${item.example.replaceAll('"', '&quot;')}"><i style="--swatch:${item.swatch}"></i><span><strong>${item.name}</strong><small>${item.label}</small></span><code>${item.example}</code></button>`).join('')
element<HTMLElement>('#help-colors').innerHTML = ARCHITECTURE_PALETTE.map((item) => `<span><i style="--swatch:${item.swatch}"></i><code>${item.name}</code></span>`).join('')
element<HTMLButtonElement>('#colors-btn').addEventListener('click', () => togglePopover(colorsPopover))
element<HTMLButtonElement>('#save-btn').addEventListener('click', saveCurrentDiagram)
element<HTMLButtonElement>('#saved-btn').addEventListener('click', openSavedPopover)
saveLocalButton.addEventListener('click', submitNameAction)
element<HTMLButtonElement>('#export-btn').addEventListener('click', () => togglePopover(exportPopover))

diagramName.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); submitNameAction() }
})

savedList.addEventListener('click', (event) => {
  const target = event.target as HTMLElement
  const openButton = target.closest<HTMLButtonElement>('[data-open-diagram]')
  if (openButton) {
    const diagram = savedDiagrams.find((item) => item.id === openButton.dataset.openDiagram)
    if (!diagram) return
    activeDiagramId = diagram.id
    storage.set('mermaid-wall-active-diagram', diagram.id)
    diagramName.value = diagram.name
    editor.value = diagram.code
    storage.set('mermaid-wall-code', diagram.code)
    manualTransform = false
    savedPopover.hidden = true
    setStatus(`Opened “${diagram.name}”`)
    queueRender()
    editor.focus()
    return
  }

  const renameButton = target.closest<HTMLButtonElement>('[data-rename-diagram]')
  if (renameButton) {
    event.stopPropagation()
    const diagram = savedDiagrams.find((item) => item.id === renameButton.dataset.renameDiagram)
    if (diagram) openNamePopover('rename', diagram)
    return
  }

  const duplicateButton = target.closest<HTMLButtonElement>('[data-duplicate-diagram]')
  if (duplicateButton) {
    event.stopPropagation()
    const diagram = savedDiagrams.find((item) => item.id === duplicateButton.dataset.duplicateDiagram)
    if (diagram) openNamePopover('duplicate', diagram)
    return
  }

  const deleteButton = target.closest<HTMLButtonElement>('[data-delete-diagram]')
  if (!deleteButton) return
  event.stopPropagation()
  const diagram = savedDiagrams.find((item) => item.id === deleteButton.dataset.deleteDiagram)
  if (!diagram || !window.confirm(`Delete “${diagram.name}” from this browser?`)) return
  if (!deleteSavedDiagram(browserStorage, diagram.id)) {
    setStatus('Could not delete the saved diagram.', true)
    return
  }
  if (activeDiagramId === diagram.id) {
    activeDiagramId = null
    storage.set('mermaid-wall-active-diagram', '')
  }
  renderSavedDiagrams()
  setStatus(`Deleted “${diagram.name}”`)
})

colorsPopover.addEventListener('click', async (event) => {
  const row = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-snippet]')
  if (!row) return
  try { await navigator.clipboard.writeText(row.dataset.snippet ?? ''); setStatus('Color snippet copied') } catch { setStatus('Could not copy snippet', true) }
  colorsPopover.hidden = true
})

function currentSvgMarkup(rasterSafe = false): string {
  const svg = output.querySelector<SVGSVGElement>('svg')
  if (!svg) throw new Error('Render a diagram before exporting.')
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const viewBox = svg.viewBox.baseVal
  clone.setAttribute('width', String(viewBox.width || 800))
  clone.setAttribute('height', String(viewBox.height || 600))
  clone.style.removeProperty('width')
  clone.style.removeProperty('height')
  if (rasterSafe) {
    const sourceLabels = [...svg.querySelectorAll<SVGForeignObjectElement>('foreignObject')]
    const clonedLabels = [...clone.querySelectorAll<SVGForeignObjectElement>('foreignObject')]
    clonedLabels.forEach((foreignObject, index) => {
      const sourceContent = sourceLabels[index]?.querySelector<HTMLElement>('*')
      const style = sourceContent ? getComputedStyle(sourceContent) : null
      const lines = ((sourceContent?.innerText || sourceContent?.textContent || foreignObject.textContent || '').trim().split(/\n+/).map((line) => line.trim()).filter(Boolean))
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text')
      const centerX = foreignObject.x.baseVal.value + foreignObject.width.baseVal.value / 2
      const centerY = foreignObject.y.baseVal.value + foreignObject.height.baseVal.value / 2
      text.setAttribute('x', String(centerX))
      text.setAttribute('y', String(centerY))
      text.setAttribute('text-anchor', 'middle')
      text.setAttribute('dominant-baseline', 'middle')
      text.setAttribute('fill', style?.color || (theme === 'dark' ? '#eef3f8' : '#172033'))
      text.setAttribute('font-family', style?.fontFamily || 'Arial, sans-serif')
      text.setAttribute('font-size', style?.fontSize || '14px')
      text.setAttribute('font-weight', style?.fontWeight || '400')
      lines.forEach((line, lineIndex) => {
        const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan')
        tspan.setAttribute('x', String(centerX))
        tspan.setAttribute('dy', lineIndex === 0 ? `${-(lines.length - 1) * 0.6}em` : '1.2em')
        tspan.textContent = line
        text.append(tspan)
      })
      foreignObject.replaceWith(text)
    })
  }
  return new XMLSerializer().serializeToString(clone)
}

function currentSvgBlob(rasterSafe = false): Blob {
  return new Blob([currentSvgMarkup(rasterSafe)], { type: 'image/svg+xml;charset=utf-8' })
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

async function pngBlob(): Promise<Blob> {
  const svg = output.querySelector<SVGSVGElement>('svg')
  if (!svg) throw new Error('Render a diagram before exporting.')
  const viewBox = svg.viewBox.baseVal
  const width = Math.max(1, Math.ceil(viewBox.width || 1200))
  const height = Math.max(1, Math.ceil(viewBox.height || 800))
  const target = document.createElement('canvas')
  target.width = width * 2; target.height = height * 2
  const context = target.getContext('2d')!
  context.fillStyle = theme === 'dark' ? '#111827' : '#ffffff'
  context.fillRect(0, 0, target.width, target.height)
  const svgUrl = URL.createObjectURL(currentSvgBlob(true))
  const image = new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Could not prepare the diagram for PNG export.'))
      image.src = svgUrl
    })
    context.drawImage(image, 0, 0, target.width, target.height)
  } finally {
    URL.revokeObjectURL(svgUrl)
  }
  return await new Promise<Blob>((resolve, reject) => target.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG export failed.')), 'image/png'))
}

exportPopover.addEventListener('click', async (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-export]')
  if (!button) return
  const format = button.dataset.export!; exportPopover.hidden = true
  try {
    if (format === 'svg') { download(currentSvgBlob(), 'mermaid-wall-diagram.svg'); setStatus('SVG downloaded') }
    if (format === 'png') { download(await pngBlob(), 'mermaid-wall-diagram.png'); setStatus('PNG downloaded') }
    if (format === 'clipboard') {
      if (!('ClipboardItem' in window)) throw new Error('PNG clipboard is not supported in this browser.')
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': await pngBlob() })]); setStatus('PNG copied to clipboard')
    }
    track('diagram_exported', { format })
  } catch (error) { setStatus(error instanceof Error ? error.message : 'Export failed.', true) }
})

element<HTMLButtonElement>('#help-btn').addEventListener('click', () => helpDialog.showModal())
element<HTMLButtonElement>('[data-close-dialog]').addEventListener('click', () => helpDialog.close())
helpDialog.addEventListener('click', (event) => { if (event.target === helpDialog) helpDialog.close() })

document.addEventListener('click', (event) => {
  const target = event.target as Node
  if (!colorsPopover.contains(target) && !element('#colors-btn').contains(target)) colorsPopover.hidden = true
  if (!savePopover.contains(target) && !element('#save-btn').contains(target)) savePopover.hidden = true
  if (!savedPopover.contains(target) && !element('#saved-btn').contains(target)) savedPopover.hidden = true
  if (!exportPopover.contains(target) && !element('#export-btn').contains(target)) exportPopover.hidden = true
})

canvas.addEventListener('wheel', (event) => {
  event.preventDefault()
  const rect = canvas.getBoundingClientRect()
  zoom(event.deltaY < 0 ? 1.1 : 1 / 1.1, event.clientX - rect.left, event.clientY - rect.top)
}, { passive: false })

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return
  dragging = true; canvas.setPointerCapture(event.pointerId); dragStart = { x: event.clientX, y: event.clientY, tx: translateX, ty: translateY }; canvas.classList.add('dragging')
})
canvas.addEventListener('pointermove', (event) => {
  if (!dragging) return
  translateX = dragStart.tx + event.clientX - dragStart.x; translateY = dragStart.ty + event.clientY - dragStart.y; manualTransform = true; applyTransform()
})
canvas.addEventListener('pointerup', () => { dragging = false; canvas.classList.remove('dragging') })
canvas.addEventListener('dblclick', fitDiagram)

resizer.addEventListener('pointerdown', (event) => {
  resizer.setPointerCapture(event.pointerId)
  const startX = event.clientX; const startWidth = editorPanel.getBoundingClientRect().width
  const move = (moveEvent: PointerEvent) => {
    const next = Math.min(window.innerWidth * 0.58, Math.max(280, startWidth + moveEvent.clientX - startX))
    document.documentElement.style.setProperty('--editor-width', `${next}px`); storage.set('mermaid-wall-editor-width', String(Math.round(next))); requestAnimationFrame(fitDiagram)
  }
  const stop = () => { resizer.removeEventListener('pointermove', move); resizer.removeEventListener('pointerup', stop) }
  resizer.addEventListener('pointermove', move); resizer.addEventListener('pointerup', stop)
})

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.body.classList.contains('presenter-mode')) { setPresenter(false); return }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); saveCurrentDiagram(); return }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') { event.preventDefault(); toggleEditor() }
  const keyTarget = event.target as HTMLElement | null
  if (keyTarget instanceof HTMLInputElement || keyTarget instanceof HTMLTextAreaElement || keyTarget?.isContentEditable) return
  if (event.key === '0') fitDiagram()
  if (event.key === '+' || event.key === '=') zoom(1.2)
  if (event.key === '-') zoom(1 / 1.2)
  if (event.key.toLowerCase() === 'p') setPresenter(true)
  if (event.key === '?') helpDialog.showModal()
})

window.addEventListener('resize', () => requestAnimationFrame(fitDiagram))
void initializeAnalytics()
void renderDiagram()
}
