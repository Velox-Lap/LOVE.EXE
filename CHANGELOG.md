# LOVE.EXE — Changelog

## 5.0 — Quality & Accessibility Release
- Added a searchable Quick Launch palette using Ctrl/Cmd+K and a visible toolbar shortcut.
- Added birthday-message preview so the author can review unsaved name, date, headline, message and signature values before saving.
- Added an import review dialog that validates Content Packs before replacement, summarizes the contents, requires explicit acknowledgement, and offers an export-before-replace action.
- Added stricter image MIME and size limits for uploads and Content Pack imports.
- Added browser storage usage visibility and an explicit request for persistent storage where supported.
- Added an app-level reduced-motion option and synchronization with the operating-system `prefers-reduced-motion` setting.
- Improved keyboard focus handling for app windows, dialogs, protocol stages and the command palette.
- Added progress-bar semantics and live terminal status regions.
- Improved PWA caching: network-first navigation, stale-while-revalidate for same-origin app-shell assets, and a versioned cache name.
- Removed remote Google Fonts dependencies; offline operation now uses local system font stacks.
- Honored reduced motion during desktop reveal and handled a rejected Web Audio resume promise without an unhandled rejection.
- Kept the existing Birthday Protocol, Desktop OS, local archive, Tech Lab and manual Content Transfer.

## 4.0 — The Birthday Protocol
- Added a terminal-style BIOS boot sequence with typewriter output and progress.
- Added a fictional system diagnostics animation; it does not inspect files or devices.
- Added a visual-only remote handshake simulation; it makes no network request and provides no remote access.
- Added a three-fragment puzzle and a personalized birthday reveal.
- Added sound toggle, glitch transitions, mobile layout and reduced-motion support.

## Earlier builds
See prior package notes for Build 01–03 features.
