import { describe, expect, it } from 'vitest'
import { ARCHITECTURE_PALETTE, diagramTypeOf, friendlyRenderError, prepareDiagram } from './palette'

describe('prepareDiagram', () => {
  it('injects every built-in class after a flowchart header', () => {
    const prepared = prepareDiagram('flowchart LR\n  A[Web]:::ui --> B[(DB)]:::data')
    const lines = prepared.code.split('\n')
    expect(lines[0]).toBe('flowchart LR')
    expect(lines[1]).toContain('classDef ui')
    expect(prepared.injectedLineCount).toBe(ARCHITECTURE_PALETTE.length)
    expect(prepared.usedClasses).toEqual(['ui', 'data'])
  })

  it('does not change non-flowchart diagrams', () => {
    const source = 'sequenceDiagram\n  Alice->>Bob: Hello'
    expect(prepareDiagram(source)).toMatchObject({ code: source, injectedLineCount: 0, diagramType: 'sequence' })
  })

  it('allows a user classDef later in the source to override the default', () => {
    const prepared = prepareDiagram('graph TD\n  classDef ui fill:#fff\n  A:::ui')
    expect(prepared.code.indexOf('classDef ui fill:#fff')).toBeGreaterThan(prepared.code.indexOf(ARCHITECTURE_PALETTE[0].definition))
  })
})

describe('diagramTypeOf', () => {
  it.each([
    ['flowchart TD\n A-->B', 'flowchart'],
    ['sequenceDiagram\n A->>B: hi', 'sequence'],
    ['stateDiagram-v2\n [*]-->A', 'state'],
  ])('detects %s as %s', (source, type) => expect(diagramTypeOf(source)).toBe(type))
})

describe('friendlyRenderError', () => {
  it('maps injected Mermaid lines back to editor lines', () => {
    expect(friendlyRenderError(new Error('Parse error on line 12'), 9)).toContain('line 3')
  })

  it('never reports a line below one', () => {
    expect(friendlyRenderError(new Error('Error on line 2'), 9)).toContain('line 1')
  })
})
