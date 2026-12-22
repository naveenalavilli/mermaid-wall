export const SAVED_DIAGRAMS_KEY = 'mermaid-wall-saved-diagrams-v1'

export interface SavedDiagram {
  id: string
  name: string
  code: string
  updatedAt: number
}

export interface BrowserStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function isSavedDiagram(value: unknown): value is SavedDiagram {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return typeof item.id === 'string' && Boolean(item.id) &&
    typeof item.name === 'string' && Boolean(item.name.trim()) &&
    typeof item.code === 'string' &&
    typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
}

export function normalizeDiagramName(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function readSavedDiagrams(storage: BrowserStorage): SavedDiagram[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SAVED_DIAGRAMS_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isSavedDiagram).sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

function writeSavedDiagrams(storage: BrowserStorage, diagrams: SavedDiagram[]): boolean {
  try {
    storage.setItem(SAVED_DIAGRAMS_KEY, JSON.stringify(diagrams))
    return true
  } catch {
    return false
  }
}

function makeId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `diagram-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function saveNamedDiagram(
  storage: BrowserStorage,
  nameValue: string,
  code: string,
  now = Date.now(),
  idFactory: () => string = makeId,
): SavedDiagram | null {
  const name = normalizeDiagramName(nameValue)
  if (!name || name.length > 80) return null

  const diagrams = readSavedDiagrams(storage)
  const existing = diagrams.find((diagram) => diagram.name.toLocaleLowerCase() === name.toLocaleLowerCase())
  const saved: SavedDiagram = {
    id: existing?.id ?? idFactory(),
    name,
    code,
    updatedAt: now,
  }
  const next = [saved, ...diagrams.filter((diagram) => diagram.id !== saved.id)]
  return writeSavedDiagrams(storage, next) ? saved : null
}

export function updateSavedDiagram(
  storage: BrowserStorage,
  id: string,
  code: string,
  now = Date.now(),
): SavedDiagram | null {
  const diagrams = readSavedDiagrams(storage)
  const existing = diagrams.find((diagram) => diagram.id === id)
  if (!existing) return null

  const saved = { ...existing, code, updatedAt: now }
  const next = [saved, ...diagrams.filter((diagram) => diagram.id !== id)]
  return writeSavedDiagrams(storage, next) ? saved : null
}

export function renameSavedDiagram(
  storage: BrowserStorage,
  id: string,
  nameValue: string,
  now = Date.now(),
): SavedDiagram | null {
  const name = normalizeDiagramName(nameValue)
  if (!name || name.length > 80) return null

  const diagrams = readSavedDiagrams(storage)
  const existing = diagrams.find((diagram) => diagram.id === id)
  if (!existing) return null
  const duplicateName = diagrams.some((diagram) => diagram.id !== id && diagram.name.toLocaleLowerCase() === name.toLocaleLowerCase())
  if (duplicateName) return null

  const saved = { ...existing, name, updatedAt: now }
  const next = [saved, ...diagrams.filter((diagram) => diagram.id !== id)]
  return writeSavedDiagrams(storage, next) ? saved : null
}

export function duplicateSavedDiagram(
  storage: BrowserStorage,
  id: string,
  nameValue: string,
  now = Date.now(),
  idFactory: () => string = makeId,
): SavedDiagram | null {
  const name = normalizeDiagramName(nameValue)
  if (!name || name.length > 80) return null

  const diagrams = readSavedDiagrams(storage)
  const existing = diagrams.find((diagram) => diagram.id === id)
  if (!existing) return null
  const duplicateName = diagrams.some((diagram) => diagram.name.toLocaleLowerCase() === name.toLocaleLowerCase())
  if (duplicateName) return null

  const saved: SavedDiagram = { id: idFactory(), name, code: existing.code, updatedAt: now }
  return writeSavedDiagrams(storage, [saved, ...diagrams]) ? saved : null
}

export function deleteSavedDiagram(storage: BrowserStorage, id: string): boolean {
  const diagrams = readSavedDiagrams(storage)
  return writeSavedDiagrams(storage, diagrams.filter((diagram) => diagram.id !== id))
}
