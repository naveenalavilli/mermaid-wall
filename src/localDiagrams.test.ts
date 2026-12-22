import { describe, expect, it } from 'vitest'
import {
  deleteSavedDiagram,
  duplicateSavedDiagram,
  normalizeDiagramName,
  readSavedDiagrams,
  renameSavedDiagram,
  saveNamedDiagram,
  SAVED_DIAGRAMS_KEY,
  updateSavedDiagram,
  type BrowserStorage,
} from './localDiagrams'

class MemoryStorage implements BrowserStorage {
  values = new Map<string, string>()
  getItem(key: string) { return this.values.get(key) ?? null }
  setItem(key: string, value: string) { this.values.set(key, value) }
}

describe('local diagram storage', () => {
  it('normalizes names before saving', () => {
    expect(normalizeDiagramName('  Service   map  ')).toBe('Service map')
  })

  it('creates, sorts, and updates diagrams by name without duplicating them', () => {
    const storage = new MemoryStorage()
    const first = saveNamedDiagram(storage, 'System map', 'flowchart LR\n A-->B', 10, () => 'one')
    const second = saveNamedDiagram(storage, 'Data flow', 'flowchart LR\n X-->Y', 20, () => 'two')
    const updated = saveNamedDiagram(storage, 'system MAP', 'flowchart LR\n A-->C', 30, () => 'unused')

    expect(first?.id).toBe('one')
    expect(second?.id).toBe('two')
    expect(updated?.id).toBe('one')
    expect(readSavedDiagrams(storage)).toEqual([
      { id: 'one', name: 'system MAP', code: 'flowchart LR\n A-->C', updatedAt: 30 },
      { id: 'two', name: 'Data flow', code: 'flowchart LR\n X-->Y', updatedAt: 20 },
    ])
  })

  it('deletes a saved diagram', () => {
    const storage = new MemoryStorage()
    saveNamedDiagram(storage, 'Delete me', 'graph TD\n A', 10, () => 'delete-me')
    expect(deleteSavedDiagram(storage, 'delete-me')).toBe(true)
    expect(readSavedDiagrams(storage)).toEqual([])
  })

  it('updates an existing diagram without changing its name or id', () => {
    const storage = new MemoryStorage()
    saveNamedDiagram(storage, 'System map', 'graph LR\n A', 10, () => 'system')

    expect(updateSavedDiagram(storage, 'system', 'graph LR\n A-->B', 20)).toEqual({
      id: 'system', name: 'System map', code: 'graph LR\n A-->B', updatedAt: 20,
    })
    expect(updateSavedDiagram(storage, 'missing', 'graph LR', 30)).toBeNull()
  })

  it('renames and duplicates diagrams while preventing duplicate names', () => {
    const storage = new MemoryStorage()
    saveNamedDiagram(storage, 'System map', 'graph LR\n A-->B', 10, () => 'system')
    saveNamedDiagram(storage, 'Data flow', 'graph LR\n X-->Y', 20, () => 'data')

    expect(renameSavedDiagram(storage, 'system', 'Platform map', 30)?.name).toBe('Platform map')
    expect(renameSavedDiagram(storage, 'system', 'data FLOW', 40)).toBeNull()
    expect(duplicateSavedDiagram(storage, 'system', 'Platform map copy', 50, () => 'copy')).toEqual({
      id: 'copy', name: 'Platform map copy', code: 'graph LR\n A-->B', updatedAt: 50,
    })
    expect(duplicateSavedDiagram(storage, 'system', 'Data flow', 60, () => 'unused')).toBeNull()
  })

  it('ignores invalid data and reports blocked writes', () => {
    const invalid = new MemoryStorage()
    invalid.values.set(SAVED_DIAGRAMS_KEY, '{not json')
    expect(readSavedDiagrams(invalid)).toEqual([])

    const blocked: BrowserStorage = {
      getItem: () => null,
      setItem: () => { throw new Error('blocked') },
    }
    expect(saveNamedDiagram(blocked, 'Private', 'graph LR\n A', 10, () => 'id')).toBeNull()
    expect(deleteSavedDiagram(blocked, 'id')).toBe(false)
  })

  it('rejects blank or overly long names', () => {
    const storage = new MemoryStorage()
    expect(saveNamedDiagram(storage, '   ', 'graph LR', 10, () => 'id')).toBeNull()
    expect(saveNamedDiagram(storage, 'x'.repeat(81), 'graph LR', 10, () => 'id')).toBeNull()
  })
})
