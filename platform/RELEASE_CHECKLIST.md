# LOVE.EXE Release Checklist

This checklist separates automated evidence from checks that require a real Supabase session, a deployed Preview, or physical-device review. A green CI run does not imply that manual gates have passed.

## Phase 5 — Reliability and security

### Automated gates
- [ ] Unit tests pass.
- [ ] TypeScript project checks pass.
- [ ] Vite production build passes.
- [ ] High-severity dependency audit passes.
- [ ] Chromium acceptance passes at 320, 390, 820, 1366 and 1920 CSS-pixel widths.
- [ ] Encrypted backup export and restore pass in separate isolated browser contexts.
- [ ] Invalid backup, wrong passphrase, malformed records and unsupported versions are rejected.
- [ ] Database Security Advisor has no unresolved security findings.
- [ ] Every application table in the exposed `public` schema has RLS enabled and policies are reviewed.
- [ ] Storage bucket remains private; owner and active-pair access policies are reviewed.
- [ ] Former-member access is denied after unpairing for messages, shared media and shared-world state.

### Live/manual gates
- [ ] Verify Supabase Anonymous Sign-In is enabled for the intended project.
- [ ] Create two independent browser sessions with two different Supabase user IDs.
- [ ] Create an invite, consume it exactly once from the second session, rotate an unused invite, and verify reuse is rejected.
- [ ] Verify private memories and private answers are inaccessible to the other account.
- [ ] Verify explicitly shared records are readable only while the pair is active.
- [ ] Verify message send, realtime receive, sender-only deletion and voice-note playback across both sessions.
- [ ] Verify media upload, explicit sharing, download and deletion across both sessions.
- [ ] Verify partner positions, zone collectibles and quest completion synchronize across all three campaign zones; verify former members cannot read or modify shared state.
- [ ] Unpair, then verify shared access is revoked while each owner's private records remain available to that owner.
- [ ] Restore an encrypted backup on a separate browser/device and verify the expected local records and media.
- [ ] Confirm users understand that backup restore migrates app data only. It does not recover or transfer an anonymous Supabase identity.
- [ ] Review keyboard-only operation, focus order, screen-reader labels, contrast and reduced-motion behavior.
- [ ] Review current mobile Safari and desktop Chromium behavior on physical devices.

## Phase 6 — Final release

- [ ] Latest branch commit has green CI and all automated acceptance checks.
- [ ] A fresh Preview deployment is built from the exact release candidate commit.
- [ ] Manually inspect all primary pages and responsive breakpoints in Preview.
- [ ] Complete the two-session acceptance plan above against the intended Supabase project.
- [ ] Confirm no service-role key, database password or other server secret is bundled into client assets.
- [ ] Confirm production environment variables and Supabase URL/key point to the intended project.
- [ ] Verify production database backup/recovery arrangements and document the rollback procedure.
- [ ] Run post-deployment smoke checks for onboarding, pairing, messages, media, backup/restore and unpair.
- [ ] Merge to `main` only after release gates are reviewed.
- [ ] Assign the production domain only after the release candidate passes.
- [ ] Record the deployed commit SHA and a known-good rollback target.

## Known limitations — do not describe these as completed
- Anonymous Supabase sessions cannot be recovered after browser storage is cleared. Verified-account linking and secure cloud-identity transfer are not implemented.
- Encrypted local backups contain only local app records and media; they do not contain Supabase credentials or cloud identity tokens.
- Browser reminders run only while the app is open. Push/background notifications are not implemented.
- Pixel World currently includes a three-zone co-op campaign; larger world regions, additional side quests and deeper branching outcomes remain future expansion work.
- AI integration is not configured; the app must not pretend that simulated output is a real AI service.
- Code Studio is an editor and does not execute arbitrary code.
- Preview deployment and physical-device QA remain separate from GitHub Actions acceptance tests.
