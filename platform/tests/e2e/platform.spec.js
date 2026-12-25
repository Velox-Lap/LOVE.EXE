import { test, expect } from '@playwright/test';

async function bootAsGuest(page) {
  await page.goto('/');
  await expect(page.getByLabel('CREATE YOUR PLAYER PROFILE')).toBeVisible();
  await page.getByLabel('CREATE YOUR PLAYER PROFILE').fill('Preview Player');
  await page.getByRole('button', { name: /INITIALIZE PLAYER/i }).click();
  await expect(page.locator('.platform-shell')).toBeVisible();
  await expect(page.locator('.page-heading h1')).toHaveText('System Overview');
}

async function moveWorldPlayerTo(page, targetX, targetY) {
  const path = await page.locator('.world-map').evaluate((map, target) => {
    const columns = 12;
    const tiles = Array.from(map.querySelectorAll('.world-tile'));
    const start = tiles.findIndex((tile) => tile.classList.contains('player-tile'));
    const goal = target.y * columns + target.x;
    if (start < 0 || goal < 0 || goal >= tiles.length) throw new Error('World player or target tile is missing.');
    const queue = [start];
    const previous = new Map([[start, null]]);
    const moves = [
      { dx: 0, dy: -1, label: 'Move up' },
      { dx: 0, dy: 1, label: 'Move down' },
      { dx: -1, dy: 0, label: 'Move left' },
      { dx: 1, dy: 0, label: 'Move right' }
    ];
    while (queue.length && !previous.has(goal)) {
      const current = queue.shift();
      const x = current % columns;
      const y = Math.floor(current / columns);
      for (const move of moves) {
        const nx = x + move.dx;
        const ny = y + move.dy;
        if (nx < 0 || nx >= columns || ny < 0 || ny >= tiles.length / columns) continue;
        const next = ny * columns + nx;
        if (previous.has(next) || tiles[next].classList.contains('blocked')) continue;
        previous.set(next, { from: current, label: move.label });
        queue.push(next);
      }
    }
    if (!previous.has(goal)) throw new Error('Target is unreachable from the current world position.');
    const path = [];
    let cursor = goal;
    while (cursor !== start) {
      const step = previous.get(cursor);
      path.push(step.label);
      cursor = step.from;
    }
    return path.reverse();
  }, { x: targetX, y: targetY });

  const controls = page.locator('.world-controls');
  for (const move of path) {
    await controls.getByRole('button', { name: move }).click();
  }
}

test.describe('LOVE.EXE platform browser acceptance', () => {
  test('boots a local player and renders the workspace without horizontal page overflow', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await bootAsGuest(page);

    await expect(page.locator('.sidebar .nav-item')).toHaveCount(20);

    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    }));
    expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    expect(pageErrors).toEqual([]);
  });

  test('keeps the workspace inside common desktop, tablet and mobile viewports', async ({ page }) => {
    await bootAsGuest(page);
    const viewports = [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
      { width: 820, height: 1180 },
      { width: 390, height: 844 },
      { width: 320, height: 720 }
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth
      }));
      expect(dimensions.document, JSON.stringify({ ...dimensions, target: viewport })).toBeLessThanOrEqual(viewport.width);
      expect(dimensions.body, JSON.stringify({ ...dimensions, target: viewport })).toBeLessThanOrEqual(viewport.width);
    }
  });

  test('keeps core feature pages free of horizontal overflow on narrow and wide screens', async ({ page }) => {
    await bootAsGuest(page);
    const viewports = [
      { width: 320, height: 720 },
      { width: 390, height: 844 },
      { width: 820, height: 1180 },
      { width: 1366, height: 768 }
    ];
    const sections = ['Events & Reminders', 'Media Gallery', 'Pixel World', 'Arcade Lab', 'System Settings'];

    for (const section of sections) {
      await page.getByRole('button', { name: new RegExp(section, 'i') }).click();
      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        const dimensions = await page.evaluate(() => ({
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth
        }));
        expect(dimensions.document, section + ' ' + JSON.stringify({ ...dimensions, target: viewport })).toBeLessThanOrEqual(viewport.width);
        expect(dimensions.body, section + ' ' + JSON.stringify({ ...dimensions, target: viewport })).toBeLessThanOrEqual(viewport.width);
      }
    }
  });

  test('navigates the main product sections and displays their primary content', async ({ page }) => {
    await bootAsGuest(page);

    const sections = [
      { nav: 'Events & Reminders', heading: 'Dates worth remembering.' },
      { nav: 'Memory Archive', heading: 'Memory Archive' },
      { nav: 'Media Gallery', heading: 'Moments in frames.' },
      { nav: 'Private Messages', heading: 'Between two signals.' },
      { nav: 'Pixel World', heading: 'The Signal Garden.' },
      { nav: 'Question Bank', heading: 'Discover each other.' },
      { nav: 'Code Studio', heading: 'Build something.' },
      { nav: 'System Settings', heading: 'System Settings' },
      { nav: 'Security Center', heading: 'Privacy by design.' }
    ];

    for (const section of sections) {
      await page.getByRole('button', { name: new RegExp(section.nav, 'i') }).click();
      await expect(page.locator('.page-heading h1')).toHaveText(section.nav);
      await expect(page.getByRole('heading', { name: section.heading })).toBeVisible();
    }
  });

  test('plays Signal Sequence in easy mode with the generated pattern', async ({ page }) => {
    await bootAsGuest(page);
    await page.getByRole('button', { name: /Arcade Lab/i }).click();
    const game = page.locator('.game-card').filter({ has: page.getByRole('heading', { name: 'Signal Sequence' }) });
    await game.getByLabel('DIFFICULTY').selectOption('easy');
    await game.getByRole('button', { name: 'NEW SEQUENCE' }).click();
    const display = game.locator('.sequence-display');
    const generated = (await display.textContent()) ?? '';
    expect(generated).toMatch(/^[1-4](\s+·\s+[1-4]){3}$/);
    await expect(display).toContainText('●', { timeout: 6500 });
    await expect(game.getByRole('button', { name: '1', exact: true })).toBeEnabled();
    for (const digit of generated.split('·').map((part) => part.trim())) {
      await game.getByRole('button', { name: digit, exact: true }).click();
    }
    await game.getByRole('button', { name: 'CHECK' }).click();
    await expect(game.locator('.game-result')).toContainText('SEQUENCE MATCHED');
  });

  test('plays a Memory Match round and tracks player moves', async ({ page }) => {
    await bootAsGuest(page);
    await page.getByRole('button', { name: /Arcade Lab/i }).click();
    await page.getByRole('heading', { name: 'Memory Match' }).waitFor();
    await page.getByRole('button', { name: 'START MEMORY GAME' }).click();
    await page.getByRole('button', { name: 'Reveal card 1', exact: true }).click();
    await page.getByRole('button', { name: 'Reveal card 2', exact: true }).click();
    await expect(page.locator('.memory-game-status')).toContainText('1');
    await expect(page.locator('.memory-game-grid .memory-game-tile')).toHaveCount(12);
  });

  test('creates a private yearly event and exposes its in-app reminder state', async ({ page }) => {
    await bootAsGuest(page);
    await page.getByRole('button', { name: /Events & Reminders/i }).click();
    await page.getByLabel('EVENT TITLE').fill('Sample anniversary');
    await page.getByLabel('DATE', { exact: true }).fill('2030-07-31');
    await page.getByRole('button', { name: /SAVE EVENT/i }).click();
    await expect(page.getByRole('heading', { name: 'Sample anniversary' })).toBeVisible();
    await expect(page.getByText('REPEATS YEARLY')).toBeVisible();
    await expect(page.getByRole('button', { name: 'REMINDER ON' })).toBeVisible();
    await page.getByRole('button', { name: 'EDIT Sample anniversary' }).click();
    await page.getByLabel('EVENT TITLE').fill('Updated anniversary');
    await page.getByRole('button', { name: 'UPDATE EVENT' }).click();
    await expect(page.getByRole('heading', { name: 'Updated anniversary' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sample anniversary' })).toHaveCount(0);
  });

  test('creates a local memory and exposes encrypted backup controls', async ({ page }) => {
    await bootAsGuest(page);
    await page.getByRole('button', { name: /Memory Archive/i }).click();

    await page.getByLabel('TITLE').fill('Browser acceptance memory');
    await page.getByLabel('STORY').fill('This record was saved by the platform browser test.');
    await page.getByRole('button', { name: /SAVE MEMORY/i }).click();
    await expect(page.getByRole('heading', { name: 'Browser acceptance memory' })).toBeVisible();

    await page.getByRole('button', { name: /System Settings/i }).click();
    const passphrase = page.getByLabel('BACKUP PASSPHRASE');
    await passphrase.fill('Browser-test-backup-passphrase-2026');
    const exportButton = page.getByRole('button', { name: /EXPORT BACKUP/i });
    await expect(exportButton).toBeEnabled();

    const downloadPromise = page.waitForEvent('download');
    await exportButton.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^LOVE-EXE-backup-.*\.json$/);
  });

  test('restores an encrypted backup in a fresh browser context', async ({ page, browser }, testInfo) => {
    const passphrase = 'Browser-test-backup-passphrase-2026';
    await bootAsGuest(page);
    await page.getByRole('button', { name: /Memory Archive/i }).click();
    await page.getByLabel('TITLE').fill('Cross-device recovery record');
    await page.getByLabel('STORY').fill('This record must survive an encrypted export and import.');
    await page.getByRole('button', { name: /SAVE MEMORY/i }).click();
    await expect(page.getByRole('heading', { name: 'Cross-device recovery record' })).toBeVisible();

    await page.getByRole('button', { name: /System Settings/i }).click();
    await page.getByLabel('BACKUP PASSPHRASE').fill(passphrase);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /EXPORT BACKUP/i }).click();
    const download = await downloadPromise;
    const backupPath = testInfo.outputPath('love-exe-recovery-backup.json');
    await download.saveAs(backupPath);

    const restoreContext = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    try {
      const restorePage = await restoreContext.newPage();
      await bootAsGuest(restorePage);
      await restorePage.getByRole('button', { name: /System Settings/i }).click();
      await restorePage.getByLabel('BACKUP PASSPHRASE').fill(passphrase);
      await restorePage.locator('input[type="file"][accept=".json,application/json"]').setInputFiles(backupPath);
      await expect(restorePage.locator('.backup-review')).toBeVisible();
      await expect(restorePage.locator('.backup-summary')).toContainText('1 memories');
      await restorePage.getByRole('button', { name: /CONFIRM RESTORE/i }).click();
      await expect(restorePage.getByRole('status')).toContainText('Backup restored to this browser');
      await restorePage.getByRole('button', { name: /Memory Archive/i }).click();
      await expect(restorePage.getByRole('heading', { name: 'Cross-device recovery record' })).toBeVisible();
    } finally {
      await restoreContext.close();
    }
  });


  test('opens the multi-zone campaign, keeps later zones locked, and supports NPC branch dialogue', async ({ page }) => {
    await bootAsGuest(page);
    await page.getByRole('button', { name: /Pixel World/i }).click();
    await expect(page.getByRole('heading', { name: 'The Signal Garden.' })).toBeVisible();

    const neonZone = page.getByRole('button', { name: 'Zone 02 The Neon Ruins' });
    const auroraZone = page.getByRole('button', { name: 'Zone 03 The Aurora Archive' });
    await expect(neonZone).toBeDisabled();
    await expect(auroraZone).toBeDisabled();

    const controls = page.locator('.world-controls');
    for (let step = 0; step < 3; step += 1) {
      await controls.getByRole('button', { name: 'Move down' }).click();
    }
    await controls.getByRole('button', { name: 'Move right' }).click();
    await controls.getByRole('button', { name: 'INTERACT / E' }).click();

    const choices = page.locator('.world-dialogue-choices');
    await expect(choices).toBeVisible();
    await expect(choices.getByRole('button')).toHaveCount(3);
    await choices.getByRole('button', { name: 'Ask where to begin' }).click();
    await expect(page.locator('.world-dialogue p')).toContainText('Memory Shard');
    await expect(neonZone).toBeDisabled();
  });

  test('completes all three RPG zones and unlocks the full campaign through the UI', async ({ page }) => {
    await bootAsGuest(page);
    await page.getByRole('button', { name: /Pixel World/i }).click();

    const campaign = [
      { zone: 'Zone 01 The Signal Garden', title: 'The Signal Garden.', items: [[3, 2], [9, 1], [7, 6]], beacon: [6, 3], next: 'Zone 02 The Neon Ruins' },
      { zone: 'Zone 02 The Neon Ruins', title: 'The Neon Ruins.', items: [[3, 1], [9, 2], [7, 6]], beacon: [6, 3], next: 'Zone 03 The Aurora Archive' },
      { zone: 'Zone 03 The Aurora Archive', title: 'The Aurora Archive.', items: [[3, 1], [10, 2], [2, 5], [9, 6]], beacon: [6, 3] }
    ];

    for (let index = 0; index < campaign.length; index += 1) {
      const zone = campaign[index];
      await expect(page.getByRole('heading', { name: zone.title })).toBeVisible();
      for (const [x, y] of zone.items) {
        await moveWorldPlayerTo(page, x, y);
      }
      await moveWorldPlayerTo(page, zone.beacon[0], zone.beacon[1]);
      await page.locator('.world-controls').getByRole('button', { name: 'INTERACT / E' }).click();
      await expect(page.locator('.world-dialogue p')).toContainText('QUEST COMPLETE');
      if (zone.next) {
        const nextZone = page.getByRole('button', { name: zone.next });
        await expect(nextZone).toBeEnabled();
        await nextZone.click();
      }
    }

    await expect(page.locator('.world-campaign-progress')).toContainText('3 / 3 QUESTS RESTORED');
    await expect(page.locator('.world-zone-selector button.complete')).toHaveCount(3);
    await expect(page.locator('.world-inventory')).toContainText('Aurora Crown');
  });

});
