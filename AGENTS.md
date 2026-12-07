# AGENTS.md

Guidance for coding agents working on **Fotos con precio**. It is a local web app for preparing photos of
second-hand items to sell in WhatsApp groups: pick a folder, identify and group items, set prices, export images
(and per-item collages) with the price printed on them.

## Layout

| File | What it is |
|---|---|
| `index.html` | The whole app: HTML, CSS and one `<script type="module">`. No build step. |
| `server.mjs` | Zero-dependency Node server. It serves `index.html` and runs the local AI CLIs. |
| `README.md` | User-facing docs, in Spanish. |
| `ROADMAP.md` | Planned and possible work. |

## Run

```bash
node server.mjs          # http://localhost:5178, binds 127.0.0.1 only
```

Opening `index.html` via `file://` also works, but the local CLI providers are then unavailable.

## Architecture

- **Everything happens in the browser.** Photos are read from the user's folder and drawn on `<canvas>`. They are never
  uploaded anywhere, except as downscaled JPEGs (≤1024 px) sent to the chosen AI provider for identification.
- **Identification providers** (Ajustes → "Identificar con"):
  - `claude-cli` / `codex-cli`: browser → `POST /api/identify` → `server.mjs` writes temp JPEGs, then runs
    `claude -p … --json-schema … --tools Read` or `codex exec --output-schema … --image=…` and returns the JSON.
    `claude -p` returns the result in `structured_output`.
  - `anthropic`: the browser calls the API through `@anthropic-ai/sdk` (pinned version from esm.sh) with
    `dangerouslyAllowBrowser`. Default model `claude-opus-5-5`, `effort: low`, structured output via
    `output_config.format`. Server-side `fallbacks: "default"` is sent only for opus/sonnet 5.5.
  - `openai`: the browser calls `fetch` → `/v1/chat/completions` with `response_format: json_schema` (strict).
  - All four share one JSON schema (`SCHEMA`) and one prompt (`buildPrompt`). Photos are sent in chunks of 40.
    The response maps photo **indices** to items, so never rely on array order.
- **Rendering**: `drawPhoto` (single photo) and `drawCollage` both finish with `drawOverlay`, which draws the price badge
  plus the name/footer band. `collageLayout` picks the rows/columns grid that minimises crop. `COLLAGE` is a sentinel
  "photo" used for previews and exports.
- **Draggable price badge**: `it.badge[photoId | '__collage__'] = {x, y}`. The values are fractions (0–1) of the free
  space `(W - badgeW, H - badgeH)`, so the preview (700 px) and the export (2048 px) match. `drawOverlay` returns the
  badge rect, and the drawing functions store it in `canvas._badge` for hit-testing pointer events.
- **Rotation**: `p.rot` (degrees clockwise). `bitmap(p)` returns the already-rotated bitmap, so previews, collages,
  exports and the AI images all see the rotation. List thumbnails (`<img>`) use a CSS transform.
- **Persistence** (per browser origin):
  - `localStorage['fv:settings']`: the settings, including the API key.
  - `localStorage['fv:projects']`: the project index `{folderName: meta}`, with a small thumbnail data URL.
  - `localStorage['fv:folder:<name>']`: items, photo→item assignment and per-photo rotation (`rot: {photoId: 90|180|270}`). **Text only; never store image data here.**
  - IndexedDB `fotos-venta/handles`: `FileSystemDirectoryHandle` per project (Chrome/Edge one-click reopen).
  - Photos are keyed by `filename|size`. Projects are keyed by folder name.

## Conventions

- **The UI language is Spanish (Chile).** Use CLP formatting by default (`Intl.NumberFormat('es-CL')` → `$12.990`).
- **Keep it dependency-free and build-free.** External scripts are allowed only from a CDN, with an exact pinned
  version (JSZip from cdnjs, the Anthropic SDK from esm.sh).
- **`server.mjs` must stay local-only.** It binds `127.0.0.1` and rejects cross-origin POSTs. Do not add endpoints that
  read or write arbitrary paths.
- Do not commit generated images, ZIPs or `con-precio/` folders. The `.gitignore` covers them.

## Testing

There is no test suite. Verify changes end to end in headless Chromium with `playwright-core` (installed outside
the repo) and `executablePath: '/usr/bin/chromium'`:

- `page.setInputFiles('#folder', '<dir with photos>')` loads a folder. It goes through the `webkitdirectory` fallback;
  `showDirectoryPicker` cannot be automated.
- Click `#btnZip` / `#btnCollages`, save the download, unzip it and **look at** an exported image, checking that the
  badge is readable.
- Check that no `pageerror` events fired.
- The AI path can be exercised with `curl -X POST localhost:5178/api/identify` and a JSON body
  `{provider, prompt, schema, images:[{data}]}`.
