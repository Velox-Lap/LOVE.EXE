# LOVE.EXE — Architecture Baseline

## Decision 001: Preserve the current release
The current root-level 6.0.1 birthday experience is a working, locally persisted product. Do not replace it in-place while the new platform is under construction. The new application lives under `platform/` until a migration/release decision is made.

## Decision 002: Frontend boundary
The platform frontend must not contain service-role credentials, admin SQL, unrestricted filesystem access, shell execution, or direct access to privileged APIs. All UI actions go through typed domain services.

## Decision 003: Accountless identity
Use pseudonymous guest identities and explicit pairing. A guest ID is not proof of ownership. Recovery requires a user-held recovery secret/export; never rely on browser fingerprinting.

## Decision 004: Data ownership
Private player data is owner-scoped. Shared records are visible only to active members of the paired space. Pairing, sharing, and unpairing are server-authorized operations.

## Decision 005: Local-first persistence
Use a repository interface so local IndexedDB persistence can be replaced/augmented by Supabase without coupling UI components to storage details. Define conflict resolution per aggregate, not a blanket last-write-wins rule for every object.

## Decision 006: Safe simulation boundary
Terminal, File Manager, Database Explorer, System Monitor, Network Monitor, Code Studio, and Cybersecurity Lab are application-scoped simulations. They do not inspect the host device, execute arbitrary shell commands, query production DB credentials, or scan real networks.

## Target logical layers
1. Presentation: responsive pages, components, accessible interaction.
2. Application: commands, use-cases, state transitions.
3. Domain: profiles, pairing, memories, questions, quests, game state, events.
4. Infrastructure: IndexedDB/local persistence, Supabase adapters, media storage, telemetry.
5. Security boundary: RLS, server-side authorization, validation, rate limits, audit events.

## Initial domain aggregates
- PlayerProfile
- PairSpace
- PairMembership
- PreferenceAnswer
- Question
- MemoryItem
- MediaAsset
- TimelineEntry
- Quest / QuestProgress
- Collectible / PlayerCollectible
- MiniGameRun
- EventSchedule
- NotificationPreference
- SaveSlot
- AuditEvent

## Initial sync policy
- Local changes are durable before attempting remote synchronization.
- Cloud sync is optional and retryable.
- Never silently overwrite a conflicting private/shared record.
- Media uploads use pending/uploaded/failed states.
- Pair membership changes invalidate cached shared data on both devices.

## Security invariants
- A player cannot read or mutate another player's private records.
- A paired player cannot mutate the other player's private records.
- Shared records require active pair membership.
- Pair codes are single-use, expire, and are rate-limited.
- Client-supplied role, ownership, score, or unlock flags are never trusted.
- AI integrations receive only the minimum data the player explicitly permits.
