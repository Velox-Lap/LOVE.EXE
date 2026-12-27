import { test, expect } from '@playwright/test';

async function enterDesktopThroughTestShortcut(page) {
  await page.goto('/?test=1&owner=1');
  await expect(page.locator('#protocolSkip')).toBeVisible();
  await page.locator('#protocolSkip').click();
  await expect(page.locator('#desktop')).toBeVisible();
}

async function openCreatorStudio(page) {
  // Use Quick Launch so every app remains testable even when its desktop icon
  // is below the current viewport on shorter screens.
  await page.locator('#commandButton').click();
  const launcher = page.locator('#commandResults [data-command-app="creator"]');
  await expect(launcher).toBeVisible();
  await launcher.click();
  const studio = page.locator('.app-window[data-app-id="creator"]');
  await expect(studio).toBeVisible();
  return studio;
}

test('Birthday Protocol completes the real boot, puzzle, reveal and desktop path', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('#bootEnter')).toBeVisible();
  await page.locator('#bootEnter').click();

  await expect(page.locator('#protocolPuzzle')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: '31 JULY 2026', exact: true }).click();
  await expect(page.locator('#puzzleQuestion')).toHaveText('When is the special user’s birthday?');
  await page.getByRole('button', { name: '29 DECEMBER', exact: true }).click();
  await expect(page.locator('#puzzleQuestion')).toHaveText('Decode this binary word to unlock the birthday file.');
  await expect(page.locator('#puzzleAnswerForm')).toBeVisible();
  await page.locator('#puzzleAnswer').fill('LOVE');
  await page.locator('#puzzleAnswerForm button[type="submit"]').click();

  await expect(page.locator('#protocolBirthday')).toBeVisible({ timeout: 8_000 });
  await expect(page.locator('#birthdayDateLabel')).toHaveText('29 DECEMBER');
  await page.locator('#birthdayOpenLetter').click();
  await expect(page.locator('#birthdayMessage')).toBeVisible();
  await page.locator('#birthdayEnterDesktop').click();
  await expect(page.locator('#desktop')).toBeVisible();

  expect(pageErrors).toEqual([]);
});

test('Creator Studio supports safe Timeline CRUD, keyboard tabs and persistent content', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await enterDesktopThroughTestShortcut(page);
  let studio = await openCreatorStudio(page);
  expect(pageErrors).toEqual([]);

  const untrustedTitle = 'QA <img src=x onerror=alert(1)>';
  await studio.locator('#creatorTimelineDate').fill('QA RUN');
  await studio.locator('#creatorTimelineTitle').fill(untrustedTitle);
  await studio.locator('#creatorTimelineBody').fill('Browser acceptance test content.');
  await studio.locator('#creatorTimelineTag').fill('AUTOMATED QA');
  await studio.locator('#creatorTimelineForm button[type="submit"]').click();

  const timeline = studio.locator('#creatorTimelineItems');
  const maliciousRow = timeline.locator('.creator-item').filter({ hasText: untrustedTitle });
  await expect(maliciousRow).toHaveCount(1);
  await expect(maliciousRow.locator('img')).toHaveCount(0);

  await maliciousRow.locator('[data-timeline-action="up"]').click();
  const titlesAfterMove = await timeline.locator('.creator-item-copy strong').allTextContents();
  expect(titlesAfterMove.indexOf(untrustedTitle)).toBe(titlesAfterMove.indexOf('Something wonderful') - 1);

  await maliciousRow.locator('[data-timeline-action="edit"]').click();
  await studio.locator('#creatorTimelineTitle').fill('QA updated chapter');
  await studio.locator('#creatorTimelineForm button[type="submit"]').click();
  const updatedRow = timeline.locator('.creator-item').filter({ hasText: 'QA updated chapter' });
  await expect(updatedRow).toHaveCount(1);

  page.once('dialog', (dialog) => dialog.accept());
  await updatedRow.locator('[data-timeline-action="delete"]').click();
  await expect(timeline).not.toContainText('QA updated chapter');

  await studio.locator('#creatorTabTimeline').focus();
  await studio.locator('#creatorTabTimeline').press('ArrowRight');
  await expect(studio.locator('#creatorTabMemories')).toHaveAttribute('aria-selected', 'true');
  await expect(studio.locator('#creatorPanelMemories')).toBeVisible();

  await studio.locator('#creatorMemoryTitle').fill('QA memory card');
  await studio.locator('#creatorMemoryTag').fill('AUTOMATED QA');
  await studio.locator('#creatorMemoryText').fill('A memory card created by the browser test.');
  await studio.locator('#creatorMemoryForm button[type="submit"]').click();
  await expect(studio.locator('#creatorMemoryItems')).toContainText('QA memory card');

  await studio.locator('#creatorTabLetter').click();
  await studio.locator('#creatorLetterHeading').fill('QA letter heading');
  await studio.locator('#creatorLetterBody').fill('QA letter body persists after reload.');
  await studio.locator('#creatorLetterSignature').fill('QA test');
  await studio.locator('#creatorLetterForm button[type="submit"]').click();

  await page.reload();
  await expect(page.locator('#protocolSkip')).toBeVisible();
  await page.locator('#protocolSkip').click();
  await expect(page.locator('#desktop')).toBeVisible();
  studio = await openCreatorStudio(page);
  await expect(studio.locator('#creatorTabTimeline')).toBeVisible();

  await studio.locator('#creatorTabMemories').click();
  await expect(studio.locator('#creatorMemoryItems')).toContainText('QA memory card');
  await studio.locator('#creatorTabLetter').click();
  await expect(studio.locator('#creatorLetterHeading')).toHaveValue('QA letter heading');
  await expect(studio.locator('#creatorLetterBody')).toHaveValue('QA letter body persists after reload.');

  expect(pageErrors).toEqual([]);
});

test('PWA manifest and Service Worker app shell are available in Chromium', async ({ page }) => {
  await page.goto('/');

  const manifestResponse = await page.request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toContain('LOVE.EXE 6.0.1');

  const worker = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return null;
    const registration = await navigator.serviceWorker.ready;
    return registration.active?.scriptURL || null;
  });
  expect(worker).toContain('/service-worker.js');

  const cachedPaths = await page.evaluate(async () => {
    const cache = await caches.open('love-exe-shell-v6-0-1');
    const requests = await cache.keys();
    return requests.map((request) => new URL(request.url).pathname);
  });
  expect(cachedPaths.some((pathname) => pathname.endsWith('/creator-studio.css'))).toBeTruthy();
  expect(cachedPaths.some((pathname) => pathname.endsWith('/assets/icon-192.png'))).toBeTruthy();
});

test('Memory Archive opens a card and accepts a photo', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await enterDesktopThroughTestShortcut(page);
  await page.locator('#commandButton').click();
  await page.locator('#commandResults [data-command-app="memories"]').click();
  await page.locator('.memory-card').first().click();
  await expect(page.locator('.detail-close')).toBeVisible();
  await page.locator('.detail-close').click();
  await page.locator('#memoryUpload').setInputFiles('assets/icon-192.png');
  await expect(page.locator('.uploaded-memory')).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});

for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [768, 1024], [390, 844], [360, 640]]) {
  test(`desktop items do not overlap at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await enterDesktopThroughTestShortcut(page);
    const overlaps = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.desktop-heading, .desktop-icon, .desktop-widget')]
        .map((element) => ({ name: element.textContent.trim().slice(0, 20), box: element.getBoundingClientRect() }));
      return items.flatMap((a, i) => items.slice(i + 1)
        .filter((b) => a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1)
        .map((b) => `${a.name} / ${b.name}`));
    });
    expect(overlaps).toEqual([]);
    // Every app must be reachable by clicking its own icon (scrolling if needed).
    await page.locator('.desktop-icon[data-open="creator"]').click();
    await expect(page.locator('.app-window[data-app-id="creator"]')).toBeVisible();
  });
}

test('owner tools are hidden from visitors', async ({ page }) => {
  await page.goto('/?test=1');
  await page.locator('#protocolSkip').click();
  await expect(page.locator('#desktop')).toBeVisible();
  await expect(page.locator('[data-open="settings"], [data-open="creator"], [data-command-app="settings"], [data-command-app="creator"]')).toHaveCount(0);
  await page.locator('#commandButton').click();
  await page.locator('#commandResults [data-command-app="terminal"]').click();
  for (const command of ['open creator', 'open settings', 'backup']) {
    await page.locator('#terminalInput').fill(command);
    await page.locator('#terminalInput').press('Enter');
  }
  await expect(page.locator('.app-window[data-app-id="settings"], .app-window[data-app-id="creator"]')).toHaveCount(0);
});

for (const [now, state, text] of [
  ['2027-07-30T23:59:00+07:00', 'LOCKED', 'จดหมายฉบับนี้จะเปิดได้'],
  ['2027-07-31T00:01:00+07:00', 'UNLOCKED', 'ครบหนึ่งปีแล้วนะ']
]) {
  test(`time capsule is ${state.toLowerCase()} at ${now}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(now));
    await page.goto('/?test=1');
    await page.locator('#protocolSkip').click();
    await page.locator('.desktop-icon[data-open="letters"]').click();
    await expect(page.locator('#capsuleStatus')).toContainText(state);
    await expect(page.locator('#capsuleBody')).toContainText(text);
  });
}

test('birthday question follows the date saved in Settings', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('love-exe-settings-v2', JSON.stringify({ birthdayDate: '5 May' })));
  await page.goto('/');
  await page.locator('#bootEnter').click();
  await expect(page.locator('#protocolPuzzle')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: '31 JULY 2026', exact: true }).click();
  await page.getByRole('button', { name: '5 MAY', exact: true }).click();
  await expect(page.locator('#puzzleAnswerForm')).toBeVisible();
});

test('timeline reads as a git log in the window and the terminal', async ({ page }) => {
  await page.goto('/?test=1');
  await page.locator('#protocolSkip').click();
  await page.locator('.desktop-icon[data-open="timeline"]').click();
  const commits = page.locator('#timelineList .commit-line');
  await expect(commits).toHaveCount(3);
  await expect(commits.first()).toHaveText(/^commit [0-9a-f]{7}$/);
  await expect(commits.last()).toContainText('HEAD -> main');
  const hash = (await commits.first().textContent()).split(' ')[1];
  await page.locator('#commandButton').click();
  await page.locator('#commandResults [data-command-app="terminal"]').click();
  await page.locator('#terminalInput').fill('git log');
  await page.locator('#terminalInput').press('Enter');
  await expect(page.locator('#terminalOutput')).toContainText(`${hash}  First hello`);
});
