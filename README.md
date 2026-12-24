# LOVE.EXE 6.0.1 — Quality Assurance Patch

A local-first retro-computer birthday experience with a terminal-style Birthday Protocol, a personal desktop and an editable Creator Studio.

## Start locally

1. Clone or download this repository.
2. Open a terminal in the project folder.
3. Run `py -m http.server 8000` on Windows, or `python3 -m http.server 8000`.
4. Visit `http://localhost:8000`.
5. Press **POWER ON** and complete the three puzzle fragments.

For testing, add `?test=1` to reveal **SKIP INTRO · TEST MODE**.

## Main experience

1. BIOS boot sequence with terminal output and progress.
2. Fictional diagnostics; no device or file inspection.
3. Visual-only remote handshake; it makes no network request.
4. Three-fragment local puzzle.
5. Birthday reveal with editable date, heading, message and signature.
6. Retro desktop with Memory Archive, Timeline, Letters, Terminal, Signal Match, Music Player, Tech Lab, Secret.exe, Settings and Creator Studio.

## Creator Studio

Open **Creator Studio** from the desktop, Start menu or Quick Launch.

- **Timeline:** add, edit, delete and reorder up to 40 chapters.
- **Memory Cards:** add, edit, delete and reorder up to 30 text-based cards displayed in Memory Archive. Uploaded photos stay in their separate photo archive.
- **Main Letter:** edit the greeting, body and signature displayed in Letters for You.
- Creator Studio tabs support Left/Right arrow navigation plus Home/End and expose tab/panel relationships to assistive technology.
- Editable content is rendered as text, not injected as HTML.

Content is saved in this browser under the same origin. There is no cloud account or automatic synchronization in this version.

## Personalization

Use **System Settings** for profile names, welcome copy, birthday date, headline, birthday letter, themes and reduced-motion preferences. Use **PREVIEW REVEAL** before saving. Use Creator Studio for Timeline, Memory Cards and the main letter.

## Content transfer and local storage

- Content Pack **v3** includes settings, editable story content, the saved note, game unlock state and uploaded photos.
- Import supports legacy pack versions **v1 and v2**; these older formats use the built-in starter story.
- Import validates the file and opens a review dialog before replacing local content. You must acknowledge the replacement.
- Photos are limited to 8 MB each, 100 uploaded photos, 60 MB combined photo data, and 85 MB per import package.
- Browser storage is not encrypted. Do not store passwords, financial details, health information or other secrets in the app.
- Export a separate backup before moving devices or importing a package.

## Accessibility and usability

- Press **Ctrl+K** (Windows/Linux) or **Cmd+K** (macOS) for Quick Launch.
- Native dialog elements, visible focus indicators and keyboard-operable controls are used for important flows.
- The app honors the operating system's reduced-motion preference and has an in-app setting.
- Audio starts only after a user gesture.
- Test the site on the exact phone/browser that will receive the gift.

## PWA and offline behavior

Serve the site from localhost or HTTPS. The manifest includes 192×192 and 512×512 PNG icons plus an SVG icon. The Service Worker uses network-first for page navigation and stale-while-revalidate for same-origin app-shell assets. The app shell is precached on the first successful online installation. If you publish a new release, bump `CACHE_NAME` in `service-worker.js`.

## Automated validation

Install the pinned development dependency and Chromium browser once:

```bash
npm install
npx playwright install chromium
```

Run the full local verification suite:

```bash
npm test
npm run check:js
npm run test:e2e
```

The Playwright suite runs against a local static server and covers the complete Birthday Protocol path, Creator Studio create/edit/delete and keyboard navigation, local persistence after reload, safe text rendering, and the PWA Service Worker app shell. GitHub Actions runs all three checks on pushes and pull requests.

## Project structure

- `index.html` — protocol stages, desktop, dialogs and app templates
- `styles.css` — desktop and application styles
- `birthday-protocol.css` — boot, scan, remote simulation, puzzle and reveal styles
- `ui-enhancements.css` — accessibility, dialogs, command palette and data review
- `creator-studio.css` — Creator Studio forms and editors
- `app.js` — desktop apps, local storage, Creator Studio, archive and content transfer
- `birthday-protocol.js` — boot sequence, puzzle, sound and reveal
- `service-worker.js` — app-shell caching and offline behavior
- `manifest.webmanifest` — installable PWA metadata
- `assets/` — 192px and 512px PNG fallbacks plus the SVG app icon
- `scripts/validate.mjs` — repository integrity and version-consistency checks
- `playwright.config.js` and `tests/quality.spec.js` — Chromium browser acceptance tests
- `scripts/serve.mjs` — local static server used by browser tests
- `TEST-REPORT.md` — automated and manual acceptance checks

## Before sharing

1. Replace all sample names, messages, timeline entries and puzzle clues with accurate content.
2. Add only images and audio you are allowed to share.
3. Export a Content Pack and keep a private backup.
4. Test the complete birthday sequence and Creator Studio on desktop and mobile.
5. Publish through HTTPS for PWA installation.
6. Remember that the puzzle is entertainment, not authentication. Anyone with access to a public URL can inspect client-side content and code.

## Current limitations

- No cloud sync, authentication or server-side access control is configured.
- The remote-handshake animation is fictional and visual-only.
- Puzzle answers are in client-side JavaScript and can be inspected or bypassed.
- Browser storage is local to the current origin/profile and is not encrypted.
- Full end-to-end browser testing and device compatibility checks remain necessary before presenting the site as production-verified.
