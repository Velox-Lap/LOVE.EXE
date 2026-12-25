# LOVE.EXE — Delivery Roadmap

## Working agreement
- Work on feature branches.
- Keep `main` stable.
- Open pull requests with scope, test evidence, and rollback notes.
- Do not deploy a new production experience until its build and acceptance checks pass.
- Do not create a paid backend resource without presenting the provider's explicit cost-confirmation flow.

## Phase 0 — Foundation
- [x] Product vision and requirements captured.
- [x] Architecture boundaries documented.
- [x] Delivery phases defined.
- [ ] Dedicated Supabase project created after organization selection and any cost confirmation.
- [ ] Dedicated Vercel project connected to the platform workspace.
- [ ] Platform shell scaffold and automated checks.

## Phase 1 — Platform shell
- [ ] Responsive dark sci-fi shell and design tokens.
- [ ] Boot sequence and guest profile selector.
- [ ] Virtual desktop and application registry.
- [ ] IndexedDB persistence adapter.
- [ ] Export/import and save slots.
- [ ] Accessibility and reduced-motion baseline.

## Phase 2 — Personal experience
- [ ] Profile and preference questionnaire.
- [ ] 200+ question data model and Question Bank UI.
- [ ] Gallery, Timeline, Journal, Audio Memories.
- [ ] Private/shared visibility and consent controls.

## Phase 3 — RPG
- [ ] Top-down movement and collision.
- [ ] World regions, NPCs, dialogue, quest state.
- [ ] Inventory, collectibles, checkpoints.
- [ ] Main and optional endings.

## Phase 4 — Mini-games and labs
- [x] Memory Match game with six pairs and tested move evaluation.
- [ ] Additional puzzle variants and difficulty levels.
- [ ] Time trial.
- [ ] Constrained coding challenge runtime.
- [ ] Synthetic cybersecurity lab.
- [ ] Simulation and hidden-object games.
- [ ] Co-op puzzle mechanics.

## Phase 5 — Cloud and pairing
- [ ] Guest identity and recovery.
- [ ] Pair code, QR, invitation link.
- [ ] Supabase schema and RLS tests.
- [ ] Storage and Realtime sync.
- [ ] Conflict handling and audit history.

## Phase 6 — Multiplayer and events
- [ ] Shared world synchronization.
- [ ] Consent-based chat, shared notes, voice notes.
- [x] Birthday / anniversary event engine (private local calendar, recurring dates and event countdowns).
- [x] Opt-in in-app reminder preferences (reminders fire only when LOVE.EXE is open; browser push/background delivery remains out of scope).

## Phase 7 — Advanced platform
- [ ] Virtual terminal and app-scoped file manager.
- [ ] Database explorer over safe sample data.
- [ ] Network/security simulation.
- [ ] AI assistants (opt-in).
- [ ] Developer dashboard and content management.

## Phase 8 — Release hardening
- [ ] Unit/integration/browser tests.
- [ ] RLS and abuse-case review.
- [ ] Accessibility and mobile device testing.
- [ ] Backup/restore drill.
- [ ] Performance budget and monitoring.
- [ ] Release and rollback checklist.
