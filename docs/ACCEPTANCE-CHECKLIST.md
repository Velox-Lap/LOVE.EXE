# LOVE.EXE — Live Acceptance Checklist

This checklist is for the final release gate. Automated tests and synthetic-user database tests do not replace these real-browser checks.

## Before testing
- [ ] Use two separate browser profiles or two different devices (Player A and Player B).
- [ ] Confirm the Supabase Anonymous Sign-In provider is enabled in the project dashboard.
- [ ] Use test-only names and content. Do not put passwords, recovery codes or highly sensitive personal data into the app.
- [ ] Record app build/commit, browser version, device, viewport and the result of each test.
- [ ] Export an encrypted backup before destructive or recovery tests.

## 1. Onboarding and identity
- [ ] Create Player A in Browser A and Player B in Browser B.
- [ ] Reload each browser and confirm the correct local profile is restored.
- [ ] Create a one-time invite from A and join it from B.
- [ ] Confirm a spent invite cannot be reused.
- [ ] Rotate a pending invite and confirm the previous token is rejected.
- [ ] Confirm the two profiles identify the correct paired players.
- [ ] Confirm a cleared browser session cannot silently impersonate the old identity. Account recovery remains unsupported until a verified identity provider is configured.

## 2. Private and shared content
- [ ] Save a private memory as A; confirm B cannot read it.
- [ ] Mark a separate memory as shared; confirm B can read it but cannot edit/delete A's record.
- [ ] Save a private question answer; confirm B cannot read it.
- [ ] Explicitly share another answer; confirm comparison shows it only after consent.
- [ ] Save a birthday or anniversary in Events & Reminders; confirm it stays local to that browser/profile.
- [ ] Confirm an in-app reminder appears only when the app is open on the due date.

## 3. Media, voice and messaging
- [ ] Upload a local image and audio file; reload and confirm they remain available.
- [ ] Upload a cloud-eligible file (within the documented 6 MB limit) and share it explicitly.
- [ ] Confirm the paired account can read shared media and cannot read unshared media.
- [ ] Record a short voice note after granting microphone permission.
- [ ] Confirm a voice note is visible only to the active pair after explicit sharing.
- [ ] Send text messages in both directions and confirm realtime delivery.
- [ ] Delete a message from its sender account and confirm the other member cannot delete it.

## 4. Pixel World and Arcade
- [ ] Complete all three local campaign zones in order: Signal Garden, Neon Ruins and Aurora Archive.
- [ ] Confirm Zone 02 and Zone 03 remain locked until the immediately preceding quest is completed.
- [ ] Speak with Nova, Echo and Atlas; select different dialogue branches and confirm each selection persists after reload.
- [ ] Collect every zone-specific item, return to each central beacon and interact; confirm the correct reward is unlocked.
- [ ] Save and restore a checkpoint in each zone; confirm only the position changes and that collected items, rewards and quest completion remain intact.
- [ ] Export an encrypted backup with all three zone saves, restore in another browser profile and confirm each save, inventory and dialogue choice is present.
- [ ] Pair two separate browser sessions; move both players in each zone and confirm partner positions, collectibles and quest completion synchronize.
- [ ] Confirm the server rejects an attempt to collect an item from the wrong zone or skip the campaign unlock order.
- [ ] Test keyboard controls and touch controls on a phone/tablet.
- [ ] Complete Signal Sequence and Memory Match; confirm moves/results update correctly.
- [ ] Complete the synthetic cybersecurity exercise and confirm it does not perform real network activity.

## 5. Backup, restore and unpair
- [ ] Export an encrypted backup from A using a strong, unique passphrase.
- [ ] Restore it into a separate test browser profile and verify local records and media.
- [ ] Try an incorrect passphrase and confirm restore is rejected without modifying existing data.
- [ ] Confirm legacy backup compatibility using a known legacy test file.
- [ ] Unpair A and B; confirm shared records and storage access are revoked.
- [ ] Confirm each member retains only their own private/local data and can no longer read the former partner's shared cloud media.

## 6. Responsive and accessibility review
- [ ] Review 320, 390, 768/820, 1366 and 1920 CSS-pixel viewports.
- [ ] Check long Thai/English text, long profile names, empty states, menus and toasts.
- [ ] Check forms, inputs, dialogs and navigation with keyboard only.
- [ ] Check visible focus, reduced-motion preference, contrast and 44 px touch targets.
- [ ] Test on at least one physical iOS/Android device and one desktop browser.

## 7. Release gate
- [ ] Latest branch CI: unit tests, TypeScript build, security audit and Chromium acceptance all pass.
- [ ] Supabase Security/Health Advisor has no blocking findings.
- [ ] Restore drill and RLS checks are documented.
- [ ] Vercel Preview deploys the exact approved commit and has been visually tested.
- [ ] Production rollback procedure and release notes are ready.
- [ ] Only after all required checks pass: review and merge the feature PR, then perform a controlled production release.

## Known non-goals until explicitly implemented
- Browser-background/push notifications.
- Anonymous account recovery/identity transfer.
- More than the current three-zone RPG campaign, optional side quests and deeper branching story outcomes.
- Arbitrary code execution or real network scanning.
- AI assistant responses without a configured server-side model provider.
