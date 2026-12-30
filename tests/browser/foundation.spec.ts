import { brightness, expect, overflow, test } from './helpers/app.ts';
import { textContrast } from './helpers/contrast.ts';

test('opens with the name of the academy', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Personal Chess Academy');
  await expect(page.getByRole('banner')).toContainText('Personal Chess Academy');
});

test('uses the font that is stored with the app', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('banner')).toBeVisible();
  const font = await page.evaluate(async () => {
    await document.fonts.ready;
    const wanted = getComputedStyle(document.body).fontFamily.split(',')[0]?.replaceAll('"', '');
    return { wanted, loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family) };
  });
  expect(font.wanted).toContain('Atkinson Hyperlegible');
  expect(font.loaded.join()).toContain(font.wanted);
});

test.describe('light and dark look', () => {
  test('starts light', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(await brightness(page)).toBeGreaterThan(0.7);
  });

  test('changes to dark and back', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'Dark' }).check();
    expect(await brightness(page)).toBeLessThan(0.25);
    await page.getByRole('radio', { name: 'Light' }).check();
    expect(await brightness(page)).toBeGreaterThan(0.7);
  });

  test('is remembered the next time the app opens', async ({ page, context }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'Dark' }).check();
    await page.close();
    const again = await context.newPage();
    await again.goto('/');
    await expect(again.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(await brightness(again)).toBeLessThan(0.25);
  });

  test('can be changed with the keyboard alone', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('radio', { name: 'Light' })).toBeVisible();
    for (const link of ['Play', 'History']) {
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: link })).toBeFocused();
    }
    await page.keyboard.press('Tab');
    await expect(page.getByRole('radio', { name: 'Light' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(await brightness(page)).toBeLessThan(0.25);
  });

  test('a remembered dark look never flashes white while the app is loading', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'Dark' }).check();
    // Hold back the app's code, so the page stays as it is in the first moment of loading.
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/*.js', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    await expect.poll(() => brightness(page)).toBeLessThan(0.25);
    await expect(page.getByRole('radio')).toHaveCount(0);
    release();
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  });

  for (const look of ['Light', 'Dark']) {
    test(`text is easy to read in the ${look.toLowerCase()} look`, async ({ page }) => {
      await page.goto('/');
      await page.getByRole('radio', { name: look }).check();
      const contrast = await textContrast(page);
      expect(contrast.measured).toBeGreaterThan(3);
      expect(contrast.unreadable).toEqual([]);
    });
  }
});

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['tablet held upright', 768, 1024],
] as const) {
  test(`fits on a ${name} without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeInViewport({ ratio: 1 });
    expect(await overflow(page)).toEqual([0, 0]);
  });
}
