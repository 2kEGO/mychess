import type { Page } from '@playwright/test';
import { Chess } from 'chess.js';
import { expect, test } from './helpers/app.ts';
import { background, centre, drag, drawnPieces, expectPieces, openGame, square, startGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const question = (page: Page) => page.getByRole('alertdialog');
const yourMove = (page: Page) => page.getByText('Your move', { exact: true });
const thinking = (page: Page) => page.locator('.strip').first().getByText('Thinking', { exact: true });
const board = (page: Page) => page.getByRole('group', { name: 'Chessboard' });

test.describe('Undo move', () => {
  test('takes back your move together with the answer of the bot, and you play on from there', async ({ page }) => {
    await openGame(page, 'e4 e5 Nf3 Nc6');
    await button(page, 'Undo move').click();
    await expectPieces(page, 'e4 e5');
    await expect(yourMove(page)).toBeVisible();
    // The move before it is the last move again.
    expect(await background(page, 'e5')).toBe(await background(page, 'e7'));
    expect(await background(page, 'e5')).not.toBe(await background(page, 'c5'));
    await drag(page, 'g1', 'f3');
    await expectPieces(page, 'e4 e5 Nf3 Nc6');
  });

  test('while the bot is thinking, takes back only your move', async ({ page }) => {
    await openGame(page, 'e4 e5 Nf3');
    await expect(thinking(page)).toBeVisible();
    await button(page, 'Undo move').click();
    await expect(thinking(page)).toHaveCount(0);
    await expect(yourMove(page)).toBeVisible();
    await expectPieces(page, 'e4 e5');
  });

  test('puts back what was taken, and turns a promoted piece into a pawn again', async ({ page }) => {
    const before = 'a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6';
    await openGame(page, before, { next: 'bxa8=Q Qxa8' });
    await drag(page, 'b7', 'a8');
    await page.getByRole('button', { name: 'Promote to queen' }).click();
    await expectPieces(page, `${before} bxa8=Q Qxa8`);
    await button(page, 'Undo move').click();
    await expectPieces(page, before);
  });

  test('works until no move of yours is left', async ({ page }) => {
    await openGame(page, 'd4 d5 c4 e6 Nc3', { you: 'Black' });
    await button(page, 'Undo move').click();
    await expectPieces(page, 'd4 d5 c4');
    await button(page, 'Undo move').click();
    await expectPieces(page, 'd4');
    await expect(button(page, 'Undo move')).toBeDisabled();
  });

  for (const [name, game, left] of [
    ['you gave checkmate', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'e4 e5 Bc4 Nc6 Qh5 Nf6'],
    ['the bot gave checkmate', 'f3 e5 g4 Qh4#', 'f3 e5'],
  ] as const) {
    test(`opens the game again after ${name}`, async ({ page }) => {
      await openGame(page, game);
      await expect(page.getByText(/^Checkmate on move/)).toBeVisible();
      await button(page, 'Undo move').click();
      await expect(page.getByText(/^Checkmate on move/)).toHaveCount(0);
      await expect(yourMove(page)).toBeVisible();
      await expectPieces(page, left);
    });
  }

  test('says in words what happened, for screen readers', async ({ page }) => {
    await openGame(page, 'e4 f6 d4 g5 Nc3 h6');
    await button(page, 'Undo move').click();
    await expect(page.getByRole('status')).toHaveText('You took back Nc3. Your move.');
    await button(page, 'Undo move').click();
    await expect(page.getByRole('status')).toHaveText('You took back d4. Your move.');
  });

  test('Stockfish forgets its answer, and answers your next move instead', async ({ page }) => {
    await page.goto('/');
    await startGame(page, { level: 'Easy' });
    await drag(page, 'a2', 'a4');
    await expect(thinking(page)).toBeVisible();
    await button(page, 'Undo move').click();
    await expectPieces(page, '');
    // Longer than the bot takes for any move.
    await page.waitForTimeout(1200);
    await expectPieces(page, '');
    await drag(page, 'd2', 'd4');
    await expect(yourMove(page)).toBeVisible({ timeout: 8_000 });
    const chess = new Chess();
    chess.move('d4');
    const possible = chess.moves({ verbose: true }).map(({ after }) => after.split(' ')[0]);
    await expect.poll(async () => possible.includes(await drawnPieces(page))).toBe(true);
  });
});

test.describe('Resign', () => {
  test('asks first, and nothing happens when you keep playing', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await button(page, 'Resign').click();
    await expect(question(page)).toHaveAccessibleName('Resign this game?');
    await expect(question(page)).toHaveAccessibleDescription('It counts as a loss and can’t be undone.');
    await button(page, 'Keep playing').click();
    await expect(question(page)).toHaveCount(0);
    await expect(yourMove(page)).toBeVisible();
    await drag(page, 'g1', 'f3');
    await expectPieces(page, 'e4 e5 Nf3');
  });

  test('ends the game as a loss, and that is final', async ({ page }) => {
    await openGame(page, 'e4 e5 Nf3');
    await button(page, 'Resign').click();
    await question(page).getByRole('button', { name: 'Resign' }).click();
    await expect(heading(page, 'You lost')).toBeVisible();
    await expect(page.getByText('You resigned after 2 moves')).toBeVisible();
    await expect(thinking(page)).toHaveCount(0);
    await expect(button(page, 'Undo move')).toHaveCount(0);
    await square(page, 'd2').click();
    await expect(page.getByRole('button', { name: /legal move/ })).toHaveCount(0);
  });
});

test.describe('Restart', () => {
  test('asks first, then begins again with the same colour and level', async ({ page }) => {
    await openGame(page, 'd4 d5 c4', { you: 'Black' });
    await button(page, 'Restart').click();
    await expect(question(page)).toHaveAccessibleName('Restart this game?');
    await expect(question(page)).toHaveAccessibleDescription('The moves so far won’t be saved.');
    await button(page, 'Restart game').click();
    await expect(question(page)).toHaveCount(0);
    // The bot has the white pieces, so it opens the new game.
    await expectPieces(page, 'd4');
    await expect(page.locator('.strip').first()).toContainText('Easy bot');
    await expect(page.locator('.strip').last()).toContainText('playing Black');
    await expect(button(page, 'Undo move')).toBeDisabled();
  });

  for (const [name, game, you, again] of [
    ['the game has ended', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'White', ''],
    ['only the bot has moved', 'd4', 'Black', 'd4'],
  ] as const) {
    test(`does not ask when ${name}`, async ({ page }) => {
      await openGame(page, game, { you });
      await button(page, 'Restart').click();
      await expect(question(page)).toHaveCount(0);
      await expect(heading(page, 'You won')).toHaveCount(0);
      await expectPieces(page, again);
      await expect(yourMove(page)).toBeVisible();
    });
  }
});

test('before the first move there is nothing to take back, to resign or to restart', async ({ page }) => {
  await openGame(page);
  for (const name of ['Undo move', 'Resign', 'Restart']) await expect(button(page, name)).toBeDisabled();
  await expect(button(page, 'New game')).toBeEnabled();
  await drag(page, 'e2', 'e4');
  for (const name of ['Undo move', 'Resign', 'Restart']) await expect(button(page, name)).toBeEnabled();
});

test('a double click does not answer the question that it opens', async ({ page }) => {
  await openGame(page, 'e4 e5');
  for (const name of ['Resign', 'Restart']) {
    // The red button appears under the mouse, all along the button that was clicked.
    const box = await button(page, name).boundingBox();
    for (const part of [0.1, 0.5, 0.9]) {
      await button(page, name).dblclick({ position: { x: (box?.width ?? 0) * part, y: (box?.height ?? 0) / 2 } });
      // Over "Keep playing", the second click closes the question again. That is fine, the game goes on.
      await expect(yourMove(page)).toBeVisible();
      await expectPieces(page, 'e4 e5');
      if (await question(page).isVisible()) await button(page, 'Keep playing').click();
    }
  }
  await expect(button(page, 'Undo move')).toBeEnabled();
});

test('a question goes away when you simply play on', async ({ page }) => {
  await openGame(page, 'e4 e5', { next: 'Nf3 Nc6' });
  await button(page, 'Resign').click();
  await drag(page, 'g1', 'f3');
  await expect(question(page)).toHaveCount(0);
  await expectPieces(page, 'e4 e5 Nf3 Nc6');
});

test('a question stays when the bot moves, and goes away for good when that ends the game', async ({ page }) => {
  await openGame(page, 'f3', { next: 'e5 g4 Qh4#' });
  await button(page, 'Resign').click();
  await expectPieces(page, 'f3 e5');
  await expect(question(page)).toBeVisible();
  await button(page, 'Keep playing').click();
  await drag(page, 'g2', 'g4');
  await button(page, 'Restart').click();
  await expect(question(page)).toBeVisible();
  await expect(heading(page, 'You lost')).toBeVisible();
  await expect(question(page)).toHaveCount(0);
  await button(page, 'Undo move').click();
  await expect(yourMove(page)).toBeVisible();
  await expect(question(page)).toHaveCount(0);
});

test('the buttons work with the keyboard alone, and the focus never gets lost', async ({ page }) => {
  await openGame(page, 'e4 e5 Nf3 Nc6');
  await button(page, 'Resign').press('Enter');
  await expect(button(page, 'Keep playing')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(question(page)).toHaveCount(0);
  await expect(button(page, 'Resign')).toBeFocused();
  await button(page, 'Restart').press('Enter');
  await page.keyboard.press('Enter');
  await expect(button(page, 'Restart')).toBeFocused();
  // Undo keeps the focus while it can be used again. After that, the game goes on on the board.
  await button(page, 'Undo move').press('Enter');
  await expect(button(page, 'Undo move')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Undo move')).toBeDisabled();
  await expect(board(page).locator(':focus')).toHaveCount(1);
  await drag(page, 'e2', 'e4');
  await expectPieces(page, 'e4 e5');
  await button(page, 'Resign').press('Enter');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'You lost')).toBeVisible();
  await expect(button(page, 'New game')).toBeFocused();
  await button(page, 'Restart').press('Enter');
  await expect(board(page).locator(':focus')).toHaveCount(1);
});

for (const look of ['Light', 'Dark']) {
  test(`the questions and the end of a game are easy to read in the ${look.toLowerCase()} look`, async ({ page }) => {
    await openGame(page, 'e4 e5');
    await page.getByRole('radio', { name: look }).check();
    const unreadable = async () => (await textContrast(page)).unreadable;
    await button(page, 'Resign').click();
    expect(await unreadable()).toEqual([]);
    await question(page).getByRole('button', { name: 'Resign' }).hover();
    expect(await unreadable()).toEqual([]);
    await question(page).getByRole('button', { name: 'Resign' }).click();
    await expect(heading(page, 'You lost')).toBeVisible();
    expect(await unreadable()).toEqual([]);
  });
}

/** Checks that the board, the paper and these buttons are on the screen as a whole, and that no text is cut off. */
async function expectFit(page: Page, buttons: string[]): Promise<void> {
  for (const part of [board(page), page.locator('.side .sheet'), ...buttons.map((name) => button(page, name))])
    await expect(part).toBeInViewport({ ratio: 1 });
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('.stage, .sheet, .notice, .btn')]
      .filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
      .map((e) => `${e.className}: ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`),
  );
  expect(cut).toEqual([]);
}

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['tablet held upright', 768, 1024],
] as const) {
  test.describe(`on a ${name}`, () => {
    test.use({ viewport: { width, height } });

    test('all buttons fit during a game, with a question and at the end', async ({ page }) => {
      await openGame(page, 'f3 e5', { next: 'g4 Qh4#' });
      await expectFit(page, ['Undo move', 'Resign', 'Restart', 'New game']);
      await button(page, 'Restart').click();
      await expectFit(page, ['Restart game', 'Keep playing']);
      await button(page, 'Keep playing').click();
      await drag(page, 'g2', 'g4');
      await expect(heading(page, 'You lost')).toBeVisible();
      await expectFit(page, ['New game', 'Restart', 'Undo move']);
    });

    test('all buttons fit when the bot cannot move', async ({ page, quiet }) => {
      quiet.allow(/could not (move|be evaluated)/);
      quiet.allow(/Failed to load/);
      await page.route('**/engine/*.js', (route) => route.abort());
      await page.goto('/');
      await startGame(page, { level: 'Easy' });
      const before = await centre(page, 'e4');
      await drag(page, 'e2', 'e4');
      await expect(heading(page, 'The bot can’t move')).toBeVisible();
      expect(await centre(page, 'e4')).toEqual(before);
      await expectFit(page, ['Try again', 'Undo move', 'Resign', 'Restart', 'New game']);
    });
  });
}
