# LOVE.EXE — Changelog

## 6.0.1 — Quality Assurance Patch
- Corrected the remaining V5 version labels in the welcome screen and desktop status widget.
- Versioned the Service Worker cache per patch release so clients install a clean app shell.
- Added pinned Playwright Chromium end-to-end coverage for the Birthday Protocol, Creator Studio persistence and PWA app-shell installation.
- Extended static validation to reject mismatched release labels and cache versions.

## 6.0 — Creator Studio Release
- Added Creator Studio for editing/reordering Timeline chapters, Memory Archive story cards and the main letter without editing source files.
- Added safe text-only rendering with bounded field lengths and item counts.
- Added semantic Creator Studio tabs with keyboard arrow navigation and explicit panel relationships.
- Added story content to Content Pack v3 while retaining support for legacy v1/v2 imports.
- Added Creator Studio launchers to the desktop, Start menu, Quick Launch and Terminal.
- Added 192px/512px PWA PNG fallbacks plus an SVG app icon; verified the declared raster dimensions and included all icons and Creator Studio CSS in the Service Worker app shell.
- Added repository validation and GitHub Actions CI.

## 5.0 — Quality & Accessibility Release
- Added searchable Quick Launch using Ctrl/Cmd+K.
- Added birthday-message preview and safer Content Pack import review.
- Added image upload limits, storage visibility and persistent-storage request.
- Improved reduced-motion handling, keyboard focus and dialog accessibility.
- Updated PWA caching and removed the remote Google Fonts dependency.

## 4.0 — The Birthday Protocol
- Added terminal-style BIOS boot, fictional diagnostics, visual-only remote handshake, three-fragment puzzle and personalized birthday reveal.
- Added sound toggle, glitch transitions and mobile layout.
