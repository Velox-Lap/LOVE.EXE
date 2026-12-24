# LOVE.EXE 6.0.1 — Verification Report

Date: 24 December 2026
Scope: static repository validation, JavaScript syntax checks, and automated Chromium browser acceptance tests. Device-specific PWA checks remain manual.

## Release patch

- Corrected stale V5.0 / BUILD 05 labels so visible release metadata matches V6.
- Bumped the package and Content Pack export version to 6.0.1.
- Bumped the Service Worker cache to `love-exe-shell-v6-0-1` so existing clients receive a new app shell.
- Added Playwright Test 1.66.1 as a pinned development dependency.
- Added a local static test server and Chromium acceptance tests.

## Automated checks

Run locally:

```bash
npm install
npx playwright install chromium
npm test
npm run check:js
npm run test:e2e
```

GitHub Actions executes all of these checks on pushes and pull requests. The static validator checks unique HTML IDs, local references, manifest assets, PNG signatures and dimensions, Service Worker app-shell files, feature markers, release metadata, and cache-version consistency.

## Browser acceptance coverage

- Birthday Protocol: POWER ON, diagnostics, visual-only handshake, all three puzzle fragments, birthday reveal, and desktop entry.
- Creator Studio: add, edit, delete and reorder a Timeline entry; verify untrusted markup is rendered as text.
- Creator Studio: Memory Card creation, keyboard tab navigation, Main Letter save, and persistence after reload.
- PWA: manifest response, Service Worker activation, and precached Creator Studio stylesheet.

## Remaining manual checks

- [ ] Test the exact recipient device and browser.
- [ ] Verify PWA installation affordance on the target platform.
- [ ] Reopen once offline after a successful online visit.
- [ ] Test image upload, full photo archive export/import, and legacy v1/v2 package compatibility across two browser profiles.
- [ ] Test iOS Safari and Android Chrome behavior, including audio permissions and viewport layout.

## Limitations

- No cloud sync, user authentication or server-side access control.
- Browser storage is local to one browser profile and is not encrypted.
- The puzzle is a client-side game, not authentication.
- The remote connection is visual-only.
- Passing Chromium automation does not replace testing on the final physical device.
