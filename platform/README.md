# LOVE.EXE Platform Workspace

The new application lives in `platform/` and is developed independently from the stable root-level 6.0.1 birthday experience.

## Development

```bash
cd platform
npm install
npm run dev
```

## Verification

```bash
npm test
npm run build
npm run preview
```

The production build runs the Vitest suite, TypeScript project checks, and Vite bundling. CI additionally runs a high-severity npm audit gate.

## Implemented

- Accountless guest onboarding with up to two local profiles per browser identity.
- IndexedDB persistence for profiles, written memories, question answers and local media.
- Versioned JSON backup and restore for local profiles, memories, answers, media, virtual files, achievements and world progress; imports are validated, reviewed, merged transactionally and never delete existing records.
- Supabase anonymous authentication and cloud sync when configured and enabled.
- 200 categorized prompts across ten categories.
- Free-text, single-choice, multi-choice, visual image-choice, scale and ranking answer controls.
- Private-by-default question answers and memories, with explicit shared visibility.
- One-time, high-entropy invite tokens for two-account pairing; the database stores only token hashes.
- Private two-player text messaging with Supabase Realtime, sender-only deletion and RLS-enforced pair membership.
- Server-enforced RLS for paired-player shared reads; private records remain owner-only and shared records are read-only to the other account.
- Local media gallery for image and audio files, capped at 50 files per profile and 15 MB per file.
- Local Music Player for uploaded audio files.
- Synthetic Network Monitor and Security Center with explicit privacy boundaries.
- Local Music Player for uploaded audio files.
- Chronological memory timeline combining written memories and local media.
- Virtual File Manager with per-player TXT/JSON create, edit, save and delete operations in an isolated IndexedDB filesystem.
- Code Studio text editor for JS/TS/Python/HTML/CSS/JSON files (editing only; no code execution).
- Read-only local Database Explorer, simulated System Monitor, arithmetic Calculator and synthetic Network Monitor.
- Progression achievements that unlock from saved activity without streak penalties and persist per player even if the source activity is later removed.
- Playable Signal Sequence logic challenge and a synthetic cybersecurity log-analysis challenge.
- Persistent top-down Pixel World prototype with keyboard and touch controls, three collectible fragments, NPC interaction and per-player local save state.
- App-scoped terminal interface; no OS shell, device filesystem access or real third-party network scanning.
- Responsive dark sci-fi interface.

## Data and privacy boundaries

- A browser's anonymous Supabase identity is not the same as a verified person. Two local profiles on one browser share that identity.
- Cross-device pairing connects two anonymous browser identities. It does not provide account recovery.
- Clearing browser storage can permanently remove the anonymous session and local media. Recovery and device migration are not implemented.
- Image and audio files in Media Gallery are stored locally in IndexedDB only. They are not uploaded to Supabase and are not shared across devices.
- Text memories and question answers can sync to Supabase. Only records explicitly marked shared are readable by the paired account.
- Paired player profile names are visible for identification. Private memories and private answers are not returned by the shared-read policies.
- Do not store passwords, account credentials, highly sensitive information or identifying private details.

## Current verification scope

Automated tests cover question-bank integrity, supported answer schemas, sequence evaluation, synthetic lab answer validation, Pixel World movement, map boundaries, collectible progression, and IndexedDB CRUD for profiles, memories, answers, media, virtual files and world saves. The deployment build checks TypeScript and produces the Vite bundle. A full two-device, real-browser end-to-end test still requires two independent browser sessions and manual verification of Supabase Anonymous Sign-In, invite consumption, RLS visibility, media persistence and mobile layouts.

## Not yet implemented

- Cloud media upload and cross-device media sharing.
- Account recovery, unpairing, and identity transfer.
- Realtime co-op world and synchronized multiplayer.
- Voice-message recording and attachment sharing.
- Larger pixel RPG world, branching NPC dialogue, more quests, save slots and co-op.
- Sandboxed code execution, advanced database query console and additional virtual desktop utilities.
- Real AI integrations or external notifications.
- Cloud media upload and cross-device media sharing.
- Account recovery, unpairing, and identity transfer.
- Realtime co-op world and synchronized multiplayer.
- Voice-message recording and attachment sharing.
- Larger pixel RPG world, branching NPC dialogue, more quests, save slots and co-op.
- Sandboxed code execution, advanced database query console and additional virtual desktop utilities.
- Real AI integrations or external notifications.

