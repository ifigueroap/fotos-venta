# Roadmap

Ideas and known limitations, roughly by priority. Nothing here is committed to.

## Next up

- **Phone-friendly photo selection**: add an "Elegir fotos" button (a plain `<input type="file" multiple>`) next to
  "Abrir carpeta". Selecting folders is not supported on iPhone and is unreliable on Android.
- **Collage shape option**: let the user choose square 1:1, vertical 4:5, or 9:16 for WhatsApp Status, instead of the
  automatic choice.
- **"Reservado" state**: a per-item status next to "Vendido", shown on the badge (e.g. "RESERVADO").
- **Discounted price**: an optional previous price, shown crossed out next to the new one on the badge.

## Improvements

- **Grouping across chunks**: identification sends photos in chunks of 40, so in folders with more than 40 photos,
  shots of one item can end up split across items. Options: send all photos in one request when the provider allows
  it, or run a second pass that merges items with matching names.
- **Project identity**: projects are keyed by folder name, so two different folders with the same name collide. Use
  a stable id (e.g. derived from the file list) and show the folder name separately.
- **Per-project settings**: currency, footer text and tag style are global today. They could be saved per project.
- **Merge items in one step**: today photos are moved one by one with the selector. Add a "fusionar con…" action per
  item, and possibly drag-and-drop.
- **Item order**: allow reordering items, which affects the file numbering and `lista.txt`.

## Verification gaps

- The `anthropic` and `openai` API-key providers have not been tested end to end (no keys were available).
  In particular, check that OpenAI accepts direct calls from a browser.
- Chrome/Edge one-click reopen (`showDirectoryPicker` + IndexedDB handle) has not been tested in an automated way.

## On hold

- **Cloudflare Pages deployment**: the static app (everything except `claude -p` / `codex exec`) can be served as-is.
  Saved projects belong to each origin, so moving between localhost and Pages needs Respaldo/Importar.
- **Cloudflare Worker AI proxy**: keep the API key as a Worker secret, so users don't paste keys into the browser.
  It must be protected (e.g. Cloudflare Access), or anyone could spend the credits.
