# LOVE.EXE — Delivery Roadmap

Last reviewed: 2026-12-25

## Delivery rules
- All implementation stays on `feat/platform-foundation` until the release gates are complete.
- `main` and the existing production experience remain unchanged.
- Mark a feature complete only when its implementation and automated checks exist. Live account/device checks are separate gates.
- Do not create paid services, enable paid quotas, or add provider credentials without explicit cost and configuration approval.

## Phase 0 — Foundation
- [x] Product requirements, architecture boundaries and phased delivery plan.
- [x] Dedicated Supabase project in Singapore.
- [x] Dedicated Vercel project configured for the `platform/` Vite workspace.
- [x] Platform workspace, TypeScript, unit-test and CI foundations.
- [x] Database schema, migrations, RLS policies and 200-question seed.

## Phase 1 — Platform shell
- [x] Responsive dark sci-fi application shell and shared design tokens.
- [x] Guest onboarding and up to two local profiles per browser identity.
- [x] Sidebar application registry and page navigation.
- [x] IndexedDB persistence with versioned schema migrations.
- [x] Encrypted export/import, restore review and legacy-v1 compatibility.
- [x] Reduced-motion and keyboard focus-visible baseline.
- [ ] Manual assistive-technology and physical-device accessibility review.

## Phase 2 — Personal experience
- [x] Local player profiles and profile-scoped content.
- [x] 200 categorized prompts across ten categories, with six answer formats.
- [x] Question Bank UI, editing saved answers and private/shared visibility.
- [x] Memory Archive and chronological Timeline.
- [x] Image/audio Gallery, local Music Player and explicit cloud-sharing controls.
- [x] Private-by-default storage and opt-in visibility for supported shared records.

## Phase 3 — RPG
- [x] Top-down player movement, collision boundaries and keyboard/touch controls.
- [x] One playable region (Signal Garden) and one NPC interaction (Nova).
- [x] Three collectible fragments and local per-player world save.
- [x] Realtime paired-player positions and server-validated shared fragment collection.
- [x] Three-slot quest fragment inventory with shared collection state and recovered-item indicators.
- [x] Per-player local checkpoint save/return with progress-preserving restore and validated encrypted-backup support.
- [ ] General inventory for equipment, consumables and non-quest items.
- [ ] Multiple regions/zones with persistent zone transitions.
- [ ] Branching NPC dialogue, quest chains and main/optional endings.
- [x] Quest completion now requires recovering all fragments and interacting at the central beacon; the broader story remains a compact prototype.

## Phase 4 — Mini-games and labs
- [x] Signal Sequence memory challenge with easy/normal/hard difficulty levels.
- [x] Six-pair Memory Match game with tested pair evaluation and move tracking.
- [x] Synthetic cybersecurity log-analysis exercise with constrained answer validation.
- [ ] Time-trial and additional puzzle/simulation games.
- [ ] Sandboxed coding challenge runtime.
- [ ] Co-op puzzle missions with two-account acceptance tests.
- [ ] Hidden-object game and progression integration across games.

## Phase 5 — Cloud and pairing
- [x] Anonymous guest cloud identity when Supabase Anonymous Sign-In is enabled.
- [x] One-time invite codes with hashed token storage, create/join/rotate and secure unpairing.
- [x] Supabase schema, owner checks, RLS policies and synthetic-user transaction tests.
- [x] Private cloud media storage, opt-in sharing and unpair access revocation.
- [x] Realtime text/voice messaging and shared-world updates.
- [ ] Verify Anonymous Sign-In configuration in the live project dashboard.
- [ ] End-to-end pairing on two independent browser sessions.
- [ ] QR/invite-link onboarding.
- [ ] Account linking, recovery and secure identity transfer.
- [ ] Explicit synchronization-conflict resolution and audit history.

## Phase 6 — Multiplayer and events
- [x] Shared Signal Garden fragment state and paired-player position synchronization.
- [x] Private text/voice messages with consent and pair-scoped access.
- [x] Shared-read support for records explicitly marked shared.
- [x] Private Events & Reminders: birthdays, anniversaries, milestones and custom dates.
- [x] Yearly/one-time recurrence, countdowns and opt-in in-app reminders.
- [ ] Real two-device tests for chat, media, voice and world synchronization.
- [ ] Shared cloud event calendar (events are currently local/private only).
- [ ] Browser push/background notifications (in-app reminders require the app to be open).

## Phase 7 — Advanced platform
- [x] Safe app-scoped terminal; no OS shell or device filesystem access.
- [x] Isolated virtual TXT/JSON file manager.
- [x] Read-only Database Explorer using the active local profile's records.
- [x] Synthetic Network Monitor and privacy-bounded Security Center.
- [x] Editor-only Code Studio; arbitrary code execution is intentionally disabled.
- [ ] Developer dashboard and question/content management.
- [ ] Optional AI assistant through a server-side provider integration.
- [ ] AI features require an approved provider and server-side credentials; never expose secrets in the browser bundle.

## Phase 8 — Release hardening
- [x] Unit tests and TypeScript/Vite production-build checks.
- [x] Chromium browser acceptance workflow.
- [x] Responsive overflow checks at 320, 390, 820, 1366 and 1920 CSS pixels.
- [x] Supabase RLS/abuse-case transaction tests and Security/Health Advisor review.
- [x] Encrypted backup validation and legacy import compatibility tests.
- [ ] Latest branch CI must pass after the Events and Memory Match changes.
- [ ] Manual visual QA on real desktop/tablet/mobile devices.
- [ ] Full two-device live acceptance test.
- [ ] Restore drill using a real exported backup on a separate browser profile/device.
- [ ] Performance budget, runtime monitoring and accessibility review.
- [ ] Production release/rollback checklist and deployment verification.

## Release blockers and explicit scope limits
- Do not merge this branch or change the production domain before every release gate above is resolved or explicitly deferred.
- The latest code needs a passing CI run after the Event and Memory Match additions. A prior browser run caught and identified a Playwright locator ambiguity; the locator has been corrected and the latest workflow is running.
- Vercel deployment quota has previously blocked new deployments. Do not upgrade the plan to bypass the limit.
- A healthy Supabase project and passing synthetic-user RLS tests do not prove that real anonymous sign-in, two-account pairing or cross-device media access work on actual user devices.
- Events and reminders are local to the browser and fire only while LOVE.EXE is open. They are not synchronized to the paired player and do not run as background notifications.
- Pixel World is still a single-zone RPG prototype. Shared world features are not equivalent to a full multiplayer game.
- AI, account recovery, arbitrary code execution, real packet inspection and browser background notifications are not silently simulated or represented as complete.
