# LOVE.EXE — Master Product Specification v1.0

**Status:** Approved product direction / implementation baseline  
**Product type:** Private, accountless, two-player interactive digital experience  
**Primary experience:** Tech-driven romantic pixel RPG  
**Design principle:** Full vision, progressive implementation

## 1. Product vision

LOVE.EXE is a personal digital world for two people. It combines a functional virtual desktop, a 2D top-down pixel RPG, interactive memories, question discovery, mini-games, cooperative play, and date-based surprises. Technology is a first-class part of the experience, not a decorative skin.

The target experience is more than half technology-led in its visual language, interaction model, sound design, and mechanics. The romantic and memory layer provides context and meaning; the technology layer provides the world’s structure and play.

## 2. Product principles

1. **Functional over decorative:** every app, command, game, and dashboard must perform its stated action.
2. **Accountless by default:** no mandatory email/password registration. Each player receives a pseudonymous guest identity.
3. **Local-first, cloud-capable:** the experience remains useful on one device and can synchronize when the two players explicitly pair.
4. **Consent and control:** personal answers and private memories remain private unless the owner chooses to share them.
5. **Recoverability:** explain that clearing browser data can remove local identity; provide export and recovery credentials.
6. **Safe technology simulation:** cybersecurity and networking features operate only on bundled/synthetic lab data. No real network scanning, remote access, or device inspection.
7. **No reward lockout:** the core gift and main ending remain accessible; optional achievements and secret endings are bonuses.
8. **Accessible and cross-device:** keyboard, pointer, touch, reduced motion, readable contrast, and adjustable audio.
9. **Privacy by design:** collect the minimum data needed, provide export/delete controls, and never expose secrets in client bundles.
10. **Progressive delivery:** define the complete platform now, ship tested vertical slices in phases.

## 3. Audience and roles

- **Player A / Player B:** equal participants with separate private profiles and a shared space.
- **Guest identity:** random opaque identifier, not a public username or real-world identifier.
- **Developer mode:** separate, protected tools for content authoring, diagnostics, and test data. Never expose privileged database access to the public client.

## 4. Experience architecture

### 4.1 Entry flow
- System boot animation and concise product introduction.
- Local guest profile creation.
- Choose an existing local profile or create a second profile on the same device.
- Optional pairing flow: one-time pairing code, QR code, or invitation link.
- Clear consent screen before joining shared space.
- No misleading “security scan” or fake device access.

### 4.2 Virtual Desktop
A desktop-like launcher with functional applications:
- Terminal / command palette
- Code Studio (sandboxed puzzle editor)
- Database Explorer (simulated dataset)
- Network Monitor (simulated topology and traffic)
- Security Center (synthetic log analysis)
- System Monitor (app-internal metrics only; never claims to read actual device CPU/RAM)
- File Manager (virtual game filesystem only)
- Gallery, Music Player, Notes, Calendar, Calculator
- Profile Manager, Quest Manager, Settings, Secret Archive

### 4.3 Game World
- 2D top-down camera.
- Hybrid controls: keyboard, virtual joystick, and click/tap-to-move where practical.
- Shared world containing both player characters, cute NPCs, and story characters.
- Pixel World, Digital Universe, Memory World, and Dream World regions.
- Dialogue modes: classic RPG, branching choices, and interactive dialogue.
- Hybrid save system: autosave, manual save, multiple slots, and checkpoints.

### 4.4 Narrative
Hybrid narrative architecture:
- Linear main storyline
- Branching dialogue and optional consequences
- Open-world exploration
- Mission-based chapters and quests
- Mystery investigation via clues, virtual files, and synthetic system artifacts
- Personal story content authored by the players

Endings:
- Main/true ending
- Multiple optional endings
- Secret ending
- Perfect-completion ending
- Anniversary ending
- Evolving ending based on shared, consented content

The core gift must not depend on perfect scores, streaks, or collectible completion.

## 5. Game systems

### 5.1 Mini-games
Initial catalog:
- Logic puzzles
- Memory matching / sequence recall
- Time-trial racing
- Coding challenges using a constrained educational DSL
- Cybersecurity challenges based on synthetic logs, anomaly detection, and digital-forensics evidence
- Scenario simulation
- Hidden-object search
- Cooperative puzzle/adventure/technology missions

Each game supports clear instructions, keyboard/touch accessibility, replay, personal best, and optional achievements. Scores never gate the main gift.

### 5.2 Progression
- Profile evolution
- Collectibles: badges, memory cards, character items, secret collection, couple collection
- Daily question and optional streak
- Unlockable content
- No loss of earned items or progress for missing a day

### 5.3 Question Bank
Expandable library of 200+ questions with categories including profile, food, animals/nature, entertainment, technology, lifestyle, personality, travel, fashion, hobbies, dreams, relationship, memories, and random prompts.
Question types: multiple choice, free text, image choice, ranking, and scales.
Capabilities: category browsing, random prompts, daily question, difficulty, custom questions, answer comparison, guessing each other, playful compatibility summaries, and progress tracking.
Compatibility is entertainment only, never a relationship-quality score.

### 5.4 Memory Archive
- Photo gallery with albums/tags
- Chronological memory timeline
- Text journal
- Audio memories / voice notes
- Interactive memories that can open an animation, quest, or world scene
- Consent-based private/shared visibility
- Export, delete, and backup

### 5.5 Social and co-op
- Shared world
- Emotes
- Private chat and voice messages (opt-in)
- Shared notes
- Co-op actions and missions
- Trade with confirmation and protected special items
- Photo mode saved to in-game gallery
- Virtual meeting room
- Reporting, blocking, and privacy controls where communication is enabled

### 5.6 Events and surprises
- Birthday mode
- Anniversary mode
- Scheduled surprises
- Random in-game surprises
- Secret messages
- Gift unlocks
- Countdown
- Date-aware dynamic events
- User-controlled notifications; browser/email notifications are opt-in only

## 6. Personalization and onboarding

Both players complete their own profiles and optional preference questions. The questionnaire must clearly explain why information is requested and how it is used. Players can skip any question, revise answers, or keep them private. Do not use deceptive collection or imply that answers are mandatory.

Personalization includes names/avatars, color preferences, interests, favorite categories, and shared story material. Avoid collecting passwords, account credentials, exact home addresses, school identifiers, or other unnecessary sensitive information.

## 7. Visual identity

**Chosen direction:** Sci-Fi + Pixel Art + Minimal Tech.

- Dark navy / deep-space base.
- Electric cyan, neon pink, and purple accents.
- Modern sans-serif plus monospace for system surfaces.
- Pixel-art characters and 2D environments.
- Clean, modular, functional application UI.
- Holographic/HUD details used sparingly for hierarchy.
- Subtle scanlines, particles, data streams, and restrained glitch effects.
- Responsive layouts for phone, tablet, and desktop.

## 8. Audio design

Complete, user-controlled audio system:
- Ambient sci-fi
- Electronic / synthwave
- Lo-fi
- Pixel-game UI sounds
- Cinematic cues
- Adaptive music
- Dynamic effects
- Optional character/AI voice

Separate Music, SFX, Ambient, and Voice volume. Include mute and reduced-motion controls. Audio starts only after a user gesture. Use original or properly licensed assets.

## 9. Platform and technical direction

### Frontend
- Keep the existing static birthday experience stable while the new platform is built as an isolated application workspace.
- Build the new platform with a maintainable component architecture and typed contracts.
- Responsive web first; PWA support; native iOS/Android remains a later delivery target.
- Core solo experience should work without a cloud connection.

### Backend
- Supabase is the selected backend direction: PostgreSQL, Auth (anonymous/guest identity where supported), Storage, Realtime, and Edge Functions.
- Supabase project must be dedicated to LOVE.EXE, in an organization explicitly selected by the owner.
- No reuse of unrelated databases.
- Public client uses only publishable/anon credentials and strict RLS. Service-role credentials remain server-side.
- Pairing codes are short-lived, single-use, rate-limited, and require both players' consent.
- Local-first data can be exported and restored; cloud sync is an explicit capability.

### Identity and save model
- No mandatory account registration.
- Each local player gets a pseudonymous guest identity.
- Pairing links two identities to one shared space without merging their private data.
- Recovery uses a user-held recovery code or export package; explain that a browser-only guest ID cannot be recovered after local storage is erased unless a recovery mechanism was saved.
- Do not use browser fingerprinting as identity.

### Storage and data boundaries
- Private profile answers, private notes, and private memories are owner-scoped.
- Shared content requires explicit sharing.
- Media uploads use size/type limits, signed access where appropriate, and retention/delete controls.
- No secrets, access tokens, or privileged keys in source control or frontend environment variables.

### AI
Optional hybrid AI ecosystem:
- System assistant
- Game guide
- Personal assistant
- Character AI
- Mystery AI
- Developer assistant
Use rule-based/local behavior for essential features; optional LLM/API/local-model integrations later. AI is opt-in, can be disabled, and must respect private/shared data boundaries. API keys stay server-side.

## 10. Security and privacy requirements

- RLS enabled on every user-owned or shared table.
- Policies test owner-only, paired-member, and unauthorized access cases.
- Pair membership must be validated server-side.
- No client-side trust for scores, pairing, unlocks, or permissions.
- Validate and bound all input, uploads, and imported content.
- Rate-limit pairing, messaging, and expensive endpoints.
- Activity history for important shared-content changes.
- User-accessible export and deletion.
- Backups and restore procedures documented.
- No real third-party network scanning, packet interception, remote control, or arbitrary shell execution.
- Terminal and File Manager are app-scoped simulations; Code Studio runs only constrained sandboxed challenges.

## 11. Developer ecosystem

Protected developer-only tools:
- Developer dashboard
- Debug console and structured logs
- Feature flags
- Content management
- Privacy-conscious analytics
- Database/schema inspection
- Test environment and seeded fixtures
- API and architecture documentation
- Automated unit, integration, accessibility, and browser tests

No public admin route may expose privileged database credentials or unrestricted SQL.

## 12. Quality attributes and acceptance criteria

- No uncaught runtime errors in supported browsers.
- No keyboard trap; visible focus and semantic labels.
- Reduced-motion preference respected.
- Audio is controllable and never auto-starts before interaction.
- Local save survives reload; export/import round-trip verified.
- Two-player private/shared access tests pass.
- RLS and pairing authorization tests pass before cloud release.
- Core experience degrades gracefully offline.
- No claim of real device telemetry or real cybersecurity scanning.
- Main gift remains reachable regardless of optional completion.
- Responsive acceptance on desktop, iOS Safari, and Android Chrome.
- All user content is rendered safely as text or validated media, never injected as arbitrary HTML.

## 13. Delivery strategy

### Phase 0 — Product and repository foundation
- Freeze the existing 6.0.1 experience as a stable legacy path.
- Add this specification, architecture decision records, roadmap, and development conventions.
- Establish a dedicated platform app workspace and CI checks.
- Connect a dedicated Vercel project only after the new workspace builds successfully.
- Create a dedicated Supabase project only after the owner confirms the organization and any quoted cost.

### Phase 1 — Platform shell
- New visual identity and responsive shell.
- Boot / guest profile selection.
- Virtual desktop navigation and app registry.
- Local persistence abstraction and export/import.
- Accessibility and error handling.

### Phase 2 — Personal experience
- Separate player profiles on one device.
- Question Bank and profile preferences.
- Gallery, Timeline, Journal, Audio Memories.
- Settings, sound controls, and local save slots.

### Phase 3 — RPG foundation
- 2D top-down world, movement, collision, NPCs, dialogue.
- Quest and inventory systems.
- Collectibles, achievements, checkpoints.
- Main story and safe reward progression.

### Phase 4 — Mini-games and technology labs
- Puzzle, memory, racing, coding DSL, synthetic cyber lab, simulation, hidden-object, co-op prototypes.
- Replay, personal best, accessibility.

### Phase 5 — Cloud and pairing
- Dedicated Supabase environment.
- Guest identity and recovery.
- Pairing code / QR / invitation link.
- RLS, Storage, Realtime, sync conflict strategy.
- Security and permission tests.

### Phase 6 — Multiplayer and events
- Shared world and co-op missions.
- Consent-based chat, notes, voice messages, photo mode.
- Birthday, anniversary, scheduled surprises, dynamic events.

### Phase 7 — Advanced platform
- AI ecosystem, developer dashboard, analytics, CMS, advanced virtual desktop apps.
- PWA offline improvements and native-app feasibility.

### Phase 8 — Release hardening
- Full QA, security review, accessibility, performance, device testing, backup/restore drill, documentation, release checklist.

## 14. Explicit non-goals

- No phishing, trojans, malware, spyware, credential capture, or remote control.
- No real scanning of third-party networks or devices.
- No arbitrary operating-system shell access.
- No covert collection of a partner's personal preferences.
- No public exposure of private memories or identifying details.
- No forced registration or paid dependency for the core experience.

## 15. Initial technical decision log

- Backend: Supabase (dedicated project, pending organization confirmation).
- Hosting: Vercel (dedicated project, preview-first).
- Source of truth: GitHub repository.
- Main branch: protected release target; feature work on branches and pull requests.
- Existing release: keep 6.0.1 intact while building the new platform in isolation.
- Product delivery: full platform vision, phased implementation.
