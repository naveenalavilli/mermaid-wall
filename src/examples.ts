export const DEFAULT_DIAGRAM = `flowchart LR
  User[Customer]:::ui --> Web[Web portal]:::ui
  Web --> Gateway[API gateway]:::api
  Gateway --> Identity[Identity]:::security
  Gateway --> Orders[Order service]:::service
  Orders --> Events{{Event bus}}:::queue
  Orders --> Store[(Order database)]:::data
  Events --> Partner[Shipping partner]:::external
  Legacy[Legacy ERP]:::legacy --> Orders
  Orders -. proposed .-> Insights[Insights service]:::new`

export const EXAMPLE_CODES: Record<string, string> = {
  flowchart: `flowchart LR\n  Idea[Idea]:::ui --> Review[Review]:::api --> Ship[Ship]:::service`,
  'sequence-diagram': `sequenceDiagram\n  actor User\n  User->>Web: Open dashboard\n  Web->>API: GET /summary\n  API-->>Web: Summary\n  Web-->>User: Render dashboard`,
  'class-diagram': `classDiagram\n  class Order {\n    +String id\n    +submit()\n  }\n  Customer "1" --> "many" Order`,
  'er-diagram': `erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ ORDER_ITEM : contains\n  PRODUCT ||--o{ ORDER_ITEM : appears_in`,
  'state-diagram': `stateDiagram-v2\n  [*] --> Draft\n  Draft --> Review\n  Review --> Approved\n  Review --> Draft\n  Approved --> [*]`,
  'architecture-diagram': DEFAULT_DIAGRAM,
  'microservices-architecture': `flowchart LR\n  Client[Web app]:::ui --> API[API gateway]:::api\n  API --> Orders[Orders]:::service\n  API --> Billing[Billing]:::service\n  Orders --> Bus{{Event bus}}:::queue\n  Billing --> Bus\n  Orders --> DB[(Orders DB)]:::data\n  Billing --> Pay[Payment provider]:::external`,
  'color-coding': `flowchart LR\n  UI[UI]:::ui --> API[API]:::api --> Service[Service]:::service\n  Service --> Data[(Data)]:::data\n  Service --> Queue{{Queue}}:::queue\n  API --> Auth[Auth]:::security\n  Service --> External[Partner]:::external\n  Legacy[Legacy]:::legacy --> New[New]:::new`,
}
