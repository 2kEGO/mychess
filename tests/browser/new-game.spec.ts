import type { Page } from '@playwright/test';
import { expect, test } from './helpers/app.ts';
import { expectPieces, marked, openGame, square, startGame } from './helpers/board.ts';

const heading = (page: Page) => page.getByRole('heading', { name: 'New game' });
const newGame = (page: Page) => page.getByRole('button', { name: 'New game' });
const keepPlaying = (page: Page) => page.getByRole('button', { name: 'Keep playing' });
const warning = (page: Page) => page.getByText('Starting a new game ends the one you’re playing. It won’t be saved.');

/** The square in the bottom left corner, and the letters under the board. */
async function orientation(page: Page): Promise<string> {
  const corner = await page.getByRole('group', { name: 'Chessboard' }).evaluate((board) => {
    const { left, bottom } = board.getBoundingClientRect();
    const under = document.elementsFromPoint(left + 5, bottom - 5).find((element) => element.matches('[data-square]'));
    return under?.getAttribute('data-square');
  });
  return `${corner} ${await page.locator('.files').textContent()} ${await page.locator('.ranks').textContent()}`;
}
const WHITE_BELOW = 'a1 abcdefgh 87654321';
const BLACK_BELOW = 'h8 hgfedcba 12345678';

test('New game is the first screen, with White and Medium chosen', async ({ page }) => {
  await page.goto('/');
  await expect(heading(page)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'White' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Medium' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  await expect(keepPlaying(page)).toHaveCount(0);
});

test('says how strong each opponent is, compared with you', async ({ page }) => {
  await page.goto('/');
  const levels = page.getByRole('group', { name: 'Opponent' }).locator('.choice');
  const notes = [
    'Easy A little below your level. Makes clear mistakes.',
    'Medium Above your level. Punishes mistakes.',
    'Hard Far above your level. Puts pressure on you from the start.',
  ];
  await expect(levels).toHaveText(notes, { useInnerText: true });
});

test('nothing can be moved before the game starts', async ({ page }) => {
  await page.goto('/');
  await square(page, 'e2').click();
  expect(await marked(page)).toEqual([]);
});

test('the board turns to the colour you choose', async ({ page }) => {
  await page.goto('/');
  expect(await orientation(page)).toBe(WHITE_BELOW);
  await page.getByRole('radio', { name: 'Black' }).check();
  expect(await orientation(page)).toBe(BLACK_BELOW);
  await expectPieces(page, '');
  await startGame(page);
  expect(await orientation(page)).toBe(BLACK_BELOW);
});

test('the player lines show the colour and the level you chose', async ({ page }) => {
  await page.goto('/');
  await startGame(page, { you: 'Black', level: 'Hard' });
  await expect(heading(page)).toHaveCount(0);
  await expect(page.locator('.strip').first()).toContainText('Hard bot');
  await expect(page.locator('.strip').first()).toContainText('playing White');
  await expect(page.locator('.strip').last()).toContainText('You');
  await expect(page.locator('.strip').last()).toContainText('playing Black');
});

test('leaving a running game is announced, and you can go back to it', async ({ page }) => {
  await openGame(page, 'e4 e5');
  await newGame(page).click();
  await expect(warning(page)).toBeVisible();
  await page.getByRole('radio', { name: 'Black' }).check();
  await keepPlaying(page).click();
  await expectPieces(page, 'e4 e5');
  expect(await orientation(page)).toBe(WHITE_BELOW);
  await square(page, 'g1').click();
  await expect.poll(() => marked(page)).toEqual(['e2', 'f3', 'h3']);
});

test('a new game replaces the running one', async ({ page }) => {
  await openGame(page, 'e4 e5');
  await newGame(page).click();
  await startGame(page, { you: 'White', level: 'Easy' });
  await expectPieces(page, '');
  await expect(page.locator('.strip').first()).toContainText('Easy bot');
});

test('there is no warning when there is nothing to lose', async ({ page }) => {
  await openGame(page);
  await newGame(page).click();
  await expect(heading(page)).toBeVisible();
  await expect(warning(page)).toHaveCount(0);
  await openGame(page, 'f3 e5 g4 Qh4#');
  await newGame(page).click();
  await expect(heading(page)).toBeVisible();
  await expect(warning(page)).toHaveCount(0);
  // Only the bot has moved.
  await openGame(page, 'e4', { you: 'Black' });
  await newGame(page).click();
  await expect(heading(page)).toBeVisible();
  await expect(warning(page)).toHaveCount(0);
});

test('the choices of the last game are proposed again', async ({ page }) => {
  await page.goto('/');
  await startGame(page, { you: 'Black', level: 'Easy' });
  await newGame(page).click();
  await expect(page.getByRole('radio', { name: 'Black' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Easy' })).toBeChecked();
});

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'White' }).focus();
  for (const key of ['ArrowRight', 'Tab', 'ArrowDown']) await page.keyboard.press(key);
  await expect(page.getByRole('radio', { name: 'Black' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Hard' })).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.locator('.strip').first()).toContainText('Hard bot');
  // The button that had the focus is gone, so the focus moves to the board.
  await expect(page.getByRole('button', { name: 'e7, black pawn' })).toBeFocused();
  await newGame(page).press('Enter');
  await expect(page.getByRole('radio', { name: 'Black' })).toBeFocused();
});

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['tablet held upright', 768, 1024],
] as const) {
  test(`everything fits on a ${name}, also with the warning`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, 'e4 e5');
    await newGame(page).click();
    const parts = [heading(page), warning(page), keepPlaying(page), page.getByRole('button', { name: 'Start game' })];
    for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
    const hidden = await page.evaluate(() =>
      [...document.querySelectorAll('.stage, .setup')]
        .filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
        .map((e) => `${e.className}: ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`),
    );
    expect(hidden).toEqual([]);
  });
}
