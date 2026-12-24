# LOVE.EXE 5.0 — The Birthday Protocol

A local-first retro-computer birthday experience that transitions into a personal desktop. Build 5.0 focuses on keyboard access, reduced motion, safer content transfer, storage visibility, and a more predictable offline update strategy.

## Start locally

1. Extract the `LOVE-EXE` folder.
2. Open a terminal in that folder.
3. Run `py -m http.server 8000` (Windows) or `python3 -m http.server 8000`.
4. Visit `http://localhost:8000`.
5. Press **POWER ON** and complete the three puzzle fragments.

For testing, add `?test=1` to the URL to reveal **SKIP INTRO · TEST MODE**. This shortcut is hidden during the normal birthday experience.

## Main experience

1. **Boot sequence** — keyboard-triggered start, terminal log and progress bar.
2. **System diagnostics** — a fictional visual scan; it never inspects the device.
3. **Remote handshake** — visual-only connection animation; it sends no network packets and connects to no remote system.
4. **Secret puzzle** — three locally checked fragments: relationship date, birthday date, and binary-to-text.
5. **Birthday reveal** — a personalized title, date, letter, signature, synthesized sound effects and optional confetti.
6. **Desktop OS** — Memory Archive, Timeline, Letters, Terminal, Signal Match, Music Player, Tech Lab, Secret.exe and Settings.

## Personalize before sharing

Open **Settings** on the desktop. Update the display names, welcome text, birthday date label, headline and personal message. Use **PREVIEW REVEAL** to inspect the letter before saving. Add photos to Memory Archive and use a music file that you have permission to share.

The default relationship date and puzzle answers are starter content in `birthday-protocol.js`. Update the puzzle data if the intended story uses different dates. The Timeline also contains sample entries in `index.html`; replace them with accurate memories.

## Content transfer and local storage

- Settings, notes, game unlock state and photos remain in this browser. There is no cloud account or automatic synchronization in this build.
- **Export Content Pack** creates a JSON backup containing the chosen profile fields, personal note, unlock state and photo archive.
- Import first validates the file and shows a review dialog. It does not replace anything until the user explicitly acknowledges the replacement and presses **REPLACE LOCAL DATA**.
- Export a backup before importing. Import supports content pack versions 1 and 2. The current export format is version 2.
- Photo uploads accept JPEG, PNG, WebP, GIF and AVIF; each photo is limited to 8 MB, the archive to 100 items, and an import pack to 85 MB with a 60 MB combined photo limit.
- Storage is browser-managed. The **PROTECT LOCAL DATA** control asks the browser for persistent storage where supported; the browser may decline. Keep backups regardless.
- Browser local storage and IndexedDB are not encrypted by this application. Do not use it to store passwords, financial details, health information, or other secrets. A content pack should be treated as a private file.

## Accessibility and usability

- Press **Ctrl+K** (Windows/Linux) or **Cmd+K** (macOS) to open Quick Launch. Search app names and use the keyboard to navigate results.
- Dialogs use native HTML `<dialog>` elements, and the app's launchers, settings and puzzle controls are keyboard operable.
- The app honors the device's `prefers-reduced-motion` preference and provides an additional manual reduced-motion setting.
- Sound is synthesized locally using Web Audio and starts only after a user gesture. Autoplay may be blocked by browsers; use the sound toggle if needed.
- The layout is responsive, but test it on the exact phone/browser that will receive the gift before publishing.

## PWA and offline behavior

Serve the folder from `localhost` or HTTPS. The service worker uses network-first for page navigation and stale-while-revalidate for same-origin app-shell assets. This allows new HTML to be requested when online while cached files remain available offline. An initial online visit is required to populate the cache. External fonts have been removed so the app shell has no third-party font dependency; system font stacks are used instead.

If you publish a new release, change `CACHE_NAME` in `service-worker.js` (for example, `love-exe-shell-v5.1`) so older caches can be cleaned up and new shell assets precached.

## Project structure

- `index.html` — semantic structure, protocol stages, dialogs and app templates
- `styles.css` — desktop operating system and app styles
- `birthday-protocol.css` — boot, scan, remote simulation, puzzle and reveal styles
- `ui-enhancements.css` — command palette, preview/import dialogs, focus styling, storage controls
- `app.js` — desktop apps, local storage, archive, settings, content transfer and PWA registration
- `birthday-protocol.js` — launch experience, puzzle flow, sound and motion behavior
- `service-worker.js` — app-shell caching and update strategy
- `manifest.webmanifest` — installable PWA metadata
- `assets/` — icons
- `TEST-REPORT.md` — static validation report and manual browser test checklist

## Before publishing

1. Replace all sample names, messages, timeline entries and puzzle clues with accurate content.
2. Add only photos and audio you are allowed to share.
3. Export a content pack and keep a separate backup.
4. Test the complete birthday sequence and all desktop applications on desktop and mobile browsers.
5. Serve through HTTPS for public use and PWA installation.
6. Remember that anyone who can access a public URL can view the site's visible content. The puzzle is entertainment, not authentication.

## Current limitations

- No cloud synchronization, multi-user account system or server-side access control is configured.
- The remote-connection animation is fictional and visual-only.
- The puzzle is client-side and can be inspected or bypassed; never put confidential information behind it.
- Some browser features (PWA installation, storage persistence, offline caching and audio) depend on browser support and user permissions.
- This package passed static checks in the build environment. A full interactive browser run and a device-by-device compatibility test remain necessary before presenting it as production-verified.
