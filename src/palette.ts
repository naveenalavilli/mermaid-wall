export interface PaletteItem {
  name: string
  label: string
  example: string
  definition: string
  swatch: string
}

export const ARCHITECTURE_PALETTE: PaletteItem[] = [
  { name: 'ui', label: 'Front end', example: 'A[Web portal]:::ui', swatch: '#56B4E9', definition: 'classDef ui fill:#D7F0FC,stroke:#0072B2,color:#102A43,stroke-width:2px' },
  { name: 'api', label: 'API / gateway', example: 'B[Case API]:::api', swatch: '#E69F00', definition: 'classDef api fill:#FFE8B5,stroke:#B76E00,color:#3D2A00,stroke-width:2px' },
  { name: 'service', label: 'Service', example: 'C[Worker]:::service', swatch: '#009E73', definition: 'classDef service fill:#CDEFE4,stroke:#007A59,color:#073B2C,stroke-width:2px' },
  { name: 'data', label: 'Data store', example: 'D[(Database)]:::data', swatch: '#CC79A7', definition: 'classDef data fill:#F3D5E7,stroke:#A23B76,color:#3F1630,stroke-width:2px' },
  { name: 'queue', label: 'Queue / events', example: 'E{{Event bus}}:::queue', swatch: '#F0E442', definition: 'classDef queue fill:#FFF8B8,stroke:#9C8E00,color:#332F00,stroke-width:2px' },
  { name: 'external', label: 'External system', example: 'F[Partner]:::external', swatch: '#D55E00', definition: 'classDef external fill:#FFD9C2,stroke:#B14A00,color:#401B00,stroke-width:2px' },
  { name: 'security', label: 'Identity / security', example: 'G[Identity]:::security', swatch: '#0072B2', definition: 'classDef security fill:#D6E7F5,stroke:#005A8D,color:#0B2538,stroke-width:3px' },
  { name: 'legacy', label: 'Legacy', example: 'H[Legacy ERP]:::legacy', swatch: '#7A7A7A', definition: 'classDef legacy fill:#E6E6E6,stroke:#666666,color:#262626,stroke-width:2px,stroke-dasharray:6 4' },
  { name: 'new', label: 'Proposed change', example: 'I[New service]:::new', swatch: '#8A62D3', definition: 'classDef new fill:#EEE4FF,stroke:#6F42C1,color:#2F1858,stroke-width:4px' },
]

export interface PreparedDiagram {
  code: string
  diagramType: string
  injectedLineCount: number
  usedClasses: string[]
}

export function diagramTypeOf(code: string): string {
  const match = code.match(/^\s*(?:%%\{[^\n]*\}%%\s*)?(flowchart|graph|sequenceDiagram|classDiagram|erDiagram|stateDiagram(?:-v2)?|journey|gantt|pie|mindmap|timeline|gitGraph)\b/im)
  if (!match) return 'unknown'
  return match[1].replace(/Diagram|-v2/g, '').toLowerCase()
}

export function prepareDiagram(code: string): PreparedDiagram {
  const lines = code.replace(/\r\n/g, '\n').split('\n')
  const headerIndex = lines.findIndex((line) => /^\s*(flowchart|graph)\b/i.test(line))
  const usedClasses = ARCHITECTURE_PALETTE.filter(({ name }) => new RegExp(`:::\\s*${name}\\b|\\bclass\\s+[^;\\n]+\\s+${name}\\b`, 'i').test(code)).map(({ name }) => name)
  if (headerIndex === -1) return { code, diagramType: diagramTypeOf(code), injectedLineCount: 0, usedClasses }
  const definitions = ARCHITECTURE_PALETTE.map(({ definition }) => definition)
  lines.splice(headerIndex + 1, 0, ...definitions)
  return { code: lines.join('\n'), diagramType: diagramTypeOf(code), injectedLineCount: definitions.length, usedClasses }
}

export function friendlyRenderError(error: unknown, injectedLineCount: number): string {
  const raw = error instanceof Error ? error.message : String(error)
  const firstLine = raw.split('\n').find((line) => /error|line/i.test(line)) ?? raw.split('\n')[0]
  return firstLine.replace(/line\s+(\d+)/i, (_match, value: string) => `line ${Math.max(1, Number(value) - injectedLineCount)}`)
}
