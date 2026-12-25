import { test, expect } from '@playwright/test';

async function bootAsGuest(page) {
  await page.goto('/');
  await expect(page.getByLabel('CREATE YOUR PLAYER PROFILE')).toBeVisible();
  await page.getByLabel('CREATE YOUR PLAYER PROFILE').fill('Preview Player');
  await page.getByRole('button', { name: /INITIALIZE PLAYER/i }).click();
  await expect(page.locator('.platform-shell')).toBeVisible();
  await expect(page.locator('.page-heading h1')).toHaveText('System Overview');
}

test.describe('LOVE.EXE platform browser acceptance', () => {
  test('boots a local player and renders the workspace without horizontal page overflow', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await bootAsGuest(page);

    await expect(page.locator('.sidebar .nav-item')).toHaveCount(18);

    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    }));
    expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport);
    expect(pageErrors).toEqual([]);
  });

  test('navigates the main product sections and displays their primary content', async ({ page }) => {
    await bootAsGuest(page);

    const sections = [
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
});
