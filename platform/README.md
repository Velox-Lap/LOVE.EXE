# LOVE.EXE Platform Workspace

This is the new platform application, isolated from the stable root-level 6.0.1 birthday experience.

## Local development

```bash
cd platform
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Current implementation

- Accountless guest onboarding with up to two local player profiles.
- IndexedDB persistence for profiles, memories and per-player question answers.
- Supabase anonymous authentication and cloud sync when enabled for the browser session.
- Row Level Security on user-owned database records.
- 200 categorized starter questions across ten categories (free-text response in this phase).
- Private-by-default answers with explicit opt-in sharing labels.
- Local two-player answer comparison that only displays answers both players marked shared.
- Memory journal create/list/delete.
- Daily question prompt.
- Safe app-scoped terminal commands; no OS shell or device file access.
- Responsive dark sci-fi interface.

## Important privacy and recovery limits

- Guest profiles on one browser are local player profiles under that browser's anonymous Supabase identity. They are not separate authenticated people.
- A separate device receives a different anonymous identity. Cross-device pairing, secure shared access and account recovery are not implemented yet.
- Marking an answer as shared does not currently grant access to another account. It is only an opt-in state for local comparison until pairing is implemented.
- Anonymous cloud sessions may be lost if browser storage is cleared. Do not store passwords, credentials, highly sensitive information or identifying private details.
- The app does not access the device filesystem, OS processes or third-party networks.

## Planned follow-on work

Choice, ranking and scale question formats, secure invite-code pairing, server-enforced shared-memory access, export/import recovery, media gallery, 2D game runtime, co-op missions and optional AI services.


## Two-account pairing

The platform supports anonymous, no-sign-up pairing between two browser identities. One player creates a one-time invite; the other joins using the 32-character hexadecimal token. The server stores only a SHA-256 hash of the token and consumes it when the second account joins. A pending invite can be rotated if the original token is lost.

Pairing does not make all data public. Memories and question answers remain private unless their owner explicitly marks them shared. Row Level Security grants a paired account read access only to shared records; updates and deletes remain owner-only. Player profile names are visible to the paired account so the two players can be identified in comparisons.

Anonymous sessions are tied to browser storage. Clearing browser data can permanently lose access to that anonymous identity and its cloud records. Account recovery, unpairing, and transfer to a new device are not implemented. Do not use this as a vault for credentials or sensitive personal information.
