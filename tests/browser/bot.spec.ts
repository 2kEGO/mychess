import type { Page } from '@playwright/test';
import { Chess } from 'chess.js';
import { expect, test } from './helpers/app.ts';
import { drag, drawnPieces, expectPieces, marked, openGame, square, startGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';

const yourMove = (page: Page) => page.getByText('Your move', { exact: true });
const thinking = (page: Page) => page.locator('.strip').first().getByText('Thinking', { exact: true });

/** Waits until the bot has moved, and checks that its move was legal after this game. */
async function expectLegalReply(page: Page, game: string): Promise<void> {
  const chess = new Chess();
  for (const san of game.split(' ').filter(Boolean)) chess.move(san);
  const possible = chess.moves({ verbose: true }).map(({ after }) => after.split(' ')[0]);
  await expect(yourMove(page)).toBeVisible({ timeout: 8_000 });
  await expect.poll(async () => possible.includes(await drawnPieces(page))).toBe(true);
}

test.describe('Stockfish itself', () => {
  for (const level of ['Easy', 'Medium', 'Hard'] as const) {
    test(`answers your moves as the ${level} bot`, async ({ page }) => {
      await page.goto('/');
      await startGame(page, { level });
      // No bot has an opening against this move, so all of them have to search.
      await drag(page, 'a2', 'a4');
      await expect(thinking(page)).toBeVisible();
      await expectLegalReply(page, 'a4');
    });

    test(`opens the game as the ${level} bot when you play Black`, async ({ page }) => {
      await page.goto('/');
      await startGame(page, { level, you: 'Black' });
      await expectLegalReply(page, '');
    });
  }

  test('forgets its answer when you start a new game while it is thinking', async ({ page }) => {
    await page.goto('/');
    await startGame(page, { level: 'Easy' });
    await drag(page, 'e2', 'e4');
    await page.getByRole('button', { name: 'New game' }).click();
    await startGame(page, { you: 'Black', level: 'Hard' });
    await expectLegalReply(page, '');
  });
});

test('while the bot thinks, it says so and your pieces stay where they are', async ({ page }) => {
  await openGame(page, 'e4');
  await expect(thinking(page)).toBeVisible();
  await expect(yourMove(page)).toHaveCount(0);
  await square(page, 'd2').click();
  expect(await marked(page)).toEqual([]);
  await drag(page, 'd2', 'd4');
  await expectPieces(page, 'e4');
});

test('says in words what the bot played, for screen readers', async ({ page }) => {
  await openGame(page, 'e4 Nf6');
  await expect(yourMove(page)).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Easy bot played Nf6. Your move.');
});

test('says that you are in check, and then allows only moves that answer it', async ({ page }) => {
  await openGame(page, 'e4 e5 d4 Bb4+');
  await expect(page.getByText('You’re in check', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Easy bot played Bb4+. You’re in check.');
  await square(page, 'g1').click();
  expect(await marked(page)).toEqual([]);
  await square(page, 'c2').click();
  await expect.poll(() => marked(page)).toEqual(['c3']);
});

test('the bot plays Black’s and White’s side of the board', async ({ page }) => {
  await openGame(page, 'e4 c5 Nf3 d6', { you: 'Black', next: 'd4' });
  await expect(page.getByRole('status')).toHaveText('Easy bot played d4. Your move.');
  await expectPieces(page, 'e4 c5 Nf3 d6 d4');
});

test('you can win: the game stops and says so', async ({ page }) => {
  await openGame(page, 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#');
  await expect(page.getByRole('heading', { name: 'You won' })).toBeVisible();
  await expect(page.getByText('Checkmate on move 4')).toBeVisible();
  await expect(thinking(page)).toHaveCount(0);
  await expect(yourMove(page)).toHaveCount(0);
});

test('when the engine cannot start, the app says what to do, and the game goes on after that', async ({
  page,
  quiet,
}) => {
  quiet.allow(/could not (move|be evaluated)/);
  quiet.allow(/Failed to load/);
  await page.route('**/engine/*.js', (route) => route.abort());
  await page.goto('/');
  await startGame(page, { level: 'Easy' });
  await drag(page, 'e2', 'e4');
  await expect(page.getByRole('heading', { name: 'The bot can’t move' })).toBeVisible();
  await expect(page.getByText('Check that the Start Chess Academy window is still open')).toBeVisible();
  await expect(thinking(page)).toHaveCount(0);
  await page.unroute('**/engine/*.js');
  await page.getByRole('button', { name: 'Try again' }).click();
  // That button is gone now, so the keyboard goes on from the board.
  await expect(page.getByRole('group', { name: 'Chessboard' }).locator(':focus')).toHaveCount(1);
  await expectLegalReply(page, 'e4');
  await expect(page.getByRole('heading', { name: 'The bot can’t move' })).toHaveCount(0);
});

for (const look of ['Light', 'Dark']) {
  test(`text is easy to read during a game in the ${look.toLowerCase()} look`, async ({ page }) => {
    await openGame(page, '', { next: 'e4 e5 d4 Bb4+' });
    await page.getByRole('radio', { name: look }).check();
    const unreadable = async () => (await textContrast(page)).unreadable;
    expect(await unreadable()).toEqual([]);
    await drag(page, 'e2', 'e4');
    await expect(thinking(page)).toBeVisible();
    expect(await unreadable()).toEqual([]);
    await expect(yourMove(page)).toBeVisible();
    await drag(page, 'd2', 'd4');
    await expect(page.getByText('You’re in check', { exact: true })).toBeVisible();
    expect(await unreadable()).toEqual([]);
  });
}

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['tablet held upright', 768, 1024],
] as const) {
  test(`the whole game screen fits on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, 'e4 e5');
    const parts = [
      page.getByRole('group', { name: 'Chessboard' }),
      page.locator('.strip').first(),
      page.locator('.strip').last(),
      page.locator('.side .sheet'),
      page.getByRole('button', { name: 'New game' }),
    ];
    for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
  });
}
