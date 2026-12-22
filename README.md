# Mermaid Wall

[Mermaid Wall](https://mermaidwall.web.app) is a private-by-design live Mermaid editor for architecture meetings. Type or paste Mermaid code, use built-in architecture colors, fit the diagram to the room, and switch to presenter mode. Diagram source stays in the browser.

## Features

- Debounced live Mermaid rendering that keeps the last good diagram on errors
- Built-in, projector-safe architecture classes: `ui`, `api`, `service`, `data`, `queue`, `external`, `security`, `legacy`, and `new`
- Mouse and trackpad pan/zoom, Fit, resizable or collapsible editor, and presenter mode
- SVG, 2× PNG, and PNG clipboard export
- Separate Save and Saved Diagrams controls with local open, rename, duplicate, and delete actions, plus scratch autosave and a remembered light/dark theme
- Static, pre-rendered example pages, sitemap, metadata, and structured data
- Anonymous Firebase Analytics events only; diagram code and labels are never sent

## Develop

Requires Node.js 22 or newer and Chromium for regenerating the static Mermaid example SVGs.

```bash
npm install
npm run dev
```

Run tests and make a production build:

```bash
npm test
npm run build
```

Set `VITE_ANALYTICS_ENABLED=false` during the build to disable analytics entirely.

## Deploy

The Firebase Hosting target is `mermaid-wall` in project `a2techify-labs`.

```bash
firebase deploy --only hosting:mermaid-wall
```

Pushes to `main` deploy the live site. Pull requests create Firebase preview channels. GitHub Actions requires the `FIREBASE_SERVICE_ACCOUNT` repository secret; never commit a service-account JSON file.

## Architecture color syntax

Use regular Mermaid class syntax. Mermaid Wall injects the definitions only for rendering and does not alter the editor text:

```mermaid
flowchart LR
  A[Web portal]:::ui --> B[Case API]:::api
  B --> C[(Database)]:::data
```

A user-defined `classDef` with the same name appears later and overrides the built-in definition.

## Privacy

Mermaid and all app dependencies are bundled locally. Runtime diagram rendering is entirely client-side. Analytics records only coarse actions such as diagram type, export format, presenter mode, theme changes, and color class names—never source code, node labels, error text, user IDs, or ad-personalization signals.

Named diagrams are stored only in the current browser's `localStorage`. They are never uploaded to Mermaid Wall, do not sync between devices, and are removed if the user clears that site's browser data.

## License

[MIT](LICENSE)
