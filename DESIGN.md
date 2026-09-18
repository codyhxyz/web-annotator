# Design principles

The rebuild follows four principles. They are constraints, not aspirations —
each one rules things out.

## 1. Keep it simple

- Vanilla JS, no build step, no framework. Load the folder unpacked and it runs.
- `chrome.storage.local` instead of IndexedDB + a service-worker database proxy.
- No background worker doing real work (it only opens the feed page).
- A feature that needs a server, an account, or another repo does not belong here.

## 2. Users NEVER lose their data

- Every mutation writes through to storage immediately. Nothing lives only in memory.
- Highlights that can't be re-attached to a changed page are kept and surfaced
  as unattached — never silently dropped.
- Undo/redo on every page, so a misclick is recoverable.
- One-click full export (JSON + Markdown). Your annotations are never hostage
  to the extension.

## 3. It "just works"

- Local-only: no network, no auth, no sync to break. Works offline on a fresh machine.
- Few moving parts. Every dependency and background process is a future
  "it stupidly stopped working."
- Annotations render on page load whether or not the overlay is open.

## 4. Keep the data accessible

- Feed: every annotation, every page, chronological, searchable.
- Clicking a result opens the page scrolled to the annotation.
- Export is always one click away, in open formats (JSON, Markdown).
