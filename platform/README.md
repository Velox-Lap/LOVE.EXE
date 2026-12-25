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
- Versioned JSON backup and restore for local profiles, memories, answers, media, virtual files, achievements, private events/reminders and world progress/checkpoints; new exports use AES-256-GCM with PBKDF2-SHA-256 (310,000 iterations), imports are validated and reviewed, merged transactionally and never delete existing records. Legacy v1 imports remain supported.
- Supabase anonymous authentication and cloud sync when configured and enabled.
- 200 categorized prompts across ten categories.
- Free-text, single-choice, multi-choice, visual image-choice, scale and ranking answer controls.
- Private-by-default question answers and memories, with explicit shared visibility.
- One-time, high-entropy invite tokens for two-account pairing; the database stores only token hashes.
- Private two-player text and voice messaging with Supabase Realtime, sender-only deletion and RLS-enforced pair membership. Voice notes are recorded on explicit user action, capped at 90 seconds, stored as private cloud media, and shared only with the active paired account.
- Server-enforced RLS for paired-player shared reads; private records remain owner-only and shared records are read-only to the other account.
- Local-first media gallery for images and audio, capped at 50 files per profile and 15 MB per file.
- Private Supabase Storage sync for media up to 6 MB per file, with explicit owner-controlled sharing to an active paired account and RLS on both metadata and storage objects.
- Local Music Player for uploaded audio files.
- Synthetic Network Monitor and Security Center with explicit privacy boundaries.
- Chronological memory timeline combining written memories and local media.
- Virtual File Manager with per-player TXT/JSON create, edit, save and delete operations in an isolated IndexedDB filesystem.
- Code Studio text editor for JS/TS/Python/HTML/CSS/JSON files (editing only; no code execution).
- Read-only local Database Explorer, simulated System Monitor, arithmetic Calculator and synthetic Network Monitor.
- Progression achievements that unlock from saved activity without streak penalties and persist per player even if the source activity is later removed.
- Private Events & Reminders calendar for birthdays, anniversaries, milestones and custom dates; create/edit/delete, yearly/one-time recurrence, date countdowns and opt-in in-app reminders while the app is open. Events are included in encrypted local backups and are not cloud-shared.
- Playable Signal Sequence with easy/normal/hard difficulty, six-pair Memory Match, and a synthetic cybersecurity log-analysis challenge.
- Three-zone top-down Pixel World campaign: Signal Garden, Neon Ruins and Aurora Archive. Each zone has its own map, collectibles, NPC with branch dialogue choices, beacon quest and reward. Later zones unlock in order after the previous quest is completed.
- Zone-scoped local saves, checkpoints, inventories and dialogue selections in IndexedDB; older single-zone Signal Garden saves are read as Zone 01 without destructive migration.
- Optional co-op synchronizes zone collectibles, quest completion and partner positions between the two active paired accounts. Server RPCs enforce active membership, valid zone/item combinations and quest prerequisites.
- Checkpoints are profile- and zone-scoped local saves; restoring a checkpoint changes position only and preserves that zone's collectibles, reward inventory and quest completion. Encrypted backups contain separate saves for all campaign zones and normalize older Signal Garden saves to Zone 01.
- App-scoped terminal interface; no OS shell, device filesystem access or real third-party network scanning.
- Responsive dark sci-fi interface.

## Data and privacy boundaries

- A browser's anonymous Supabase identity is not the same as a verified person. Two local profiles on one browser share that identity.
- Cross-device pairing connects two anonymous browser identities. It does not provide account recovery.
- Clearing browser storage can permanently remove the anonymous session and local media. Anonymous identity recovery and identity transfer are not implemented. Encrypted backup/restore migrates the app's local records and media only; it does not transfer or recover a Supabase login session or cloud identity. The receiving browser uses its own anonymous identity.
- Media Gallery stores every file locally in IndexedDB first. When cloud sync is connected, files up to 6 MB can also upload to a private Supabase Storage bucket; sharing is opt-in and restricted to the active paired account. Larger files remain local.
- Text memories and question answers can sync to Supabase. Only records explicitly marked shared are readable by the paired account.
- Paired player profile names are visible for identification. Private memories and private answers are not returned by the shared-read policies.
- Do not store passwords, account credentials, highly sensitive information or identifying private details.

## Current verification scope

Automated tests cover question-bank integrity, supported answer schemas, sequence evaluation, synthetic lab answer validation, Memory Match deck integrity and pair evaluation, Pixel World movement, map boundaries, collectible progression, checkpoint save/return semantics, campaign map reachability, unique collectibles, NPC/beacon/objective separation, ordered zone unlocks, independent per-zone saves, event date arithmetic (including leap days), encrypted multi-zone backup round trips and passphrase validation, strict voice-message marker validation, and IndexedDB CRUD for profiles, memories, answers, media, virtual files, events and world saves. Chromium acceptance also verifies encrypted backup export followed by restore in a separate isolated browser context. Supabase RLS tests use synthetic users inside rolled-back transactions to verify private media isolation, shared media reads, write/delete denial for the paired account, unpair access revocation, active-pair world state reads, partner position visibility and former-member access denial. The deployment build checks TypeScript and produces the Vite bundle. A full two-device, real-browser end-to-end test still requires two independent browser sessions and manual verification of Supabase Anonymous Sign-In, invite consumption, shared media playback, realtime player movement/fragment collection and mobile layouts.

## Remaining development work

- Verified-account linking, anonymous identity recovery and secure cloud-identity transfer. These require a deliberate authentication design and provider configuration; encrypted backup restore is not a substitute for cloud-session recovery.
- Full two-device acceptance with two independent Supabase sessions, including invite consumption, realtime messaging, shared media and unpair revocation.
- Preview deployment and manual release QA on physical devices, keyboard-only navigation, screen readers and rollback verification.
- Additional regions beyond the three-zone campaign, deeper branching story outcomes, optional side quests, cosmetic items and expanded save-slot management.
- Sandboxed code execution, advanced database query console and additional virtual desktop utilities.
- Optional AI integrations and external notifications; these require explicit provider credentials and configuration.

