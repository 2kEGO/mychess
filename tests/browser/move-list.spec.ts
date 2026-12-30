import type { Page } from '@playwright/test';
import { Chess } from 'chess.js';
import { GAMES } from '../core/games.ts';
import { expect, test } from './helpers/app.ts';
import { centre, drag, expectPieces, openGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';
import { storedGame } from './helpers/stored.ts';

const list = (page: Page) => page.getByRole('list', { name: 'Moves' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** The rows with a move or the place for the next one: "1 e4 e5", "2 Nf3* _". The star marks the last move, "_" the next. */
function rows(page: Page): Promise<string[]> {
  return list(page).evaluate((ol) =>
    [...ol.querySelectorAll('li:not([aria-hidden])')].map((row) =>
      [...row.children]
        .map((cell) => {
          if (cell.classList.contains('next')) return '_';
          return `${cell.textContent}${cell.getAttribute('aria-current') ? '*' : ''}`;
        })
        .join(' ')
        .trim(),
    ),
  );
}

const expectRows = (page: Page, expected: string[]) => expect.poll(() => rows(page)).toEqual(expected);

/** The numbers of the rows that can be seen, and how many pixels of a row are cut off at the edges of the list. */
function seen(page: Page): Promise<{ numbers: number[]; cut: number }> {
  return list(page).evaluate((ol) => {
    const view = ol.getBoundingClientRect();
    const result = { numbers: [] as number[], cut: 0 };
    for (const number of ol.querySelectorAll('.n')) {
      const { top, bottom } = (number.parentElement as Element).getBoundingClientRect();
      const visible = Math.min(bottom, view.bottom) - Math.max(top, view.top);
      if (visible < 0.5) continue;
      result.numbers.push(Number(number.textContent));
      result.cut = Math.max(result.cut, Math.round(bottom - top - visible));
    }
    return result;
  });
}

const LONG = GAMES.fifty.split(' ');

/** Opens a long game after this many half-moves, without playing them one after the other. The bot knows the rest. */
async function openLongGame(page: Page, halfMoves: number): Promise<void> {
  await openGame(page, LONG.slice(0, 2).join(' '), { next: LONG.slice(2).join(' ') });
  // Nothing else is written after the evaluation.
  await expect.poll(async () => (await storedGame(page)).moves.at(-1)?.evaluation).toBeDefined();
  const chess = new Chess();
  const moves = LONG.slice(0, halfMoves).map((san) => {
    const { from, to, after } = chess.move(san);
    return { san, from, to, fen: after, at: 0 };
  });
  await storedGame(page, (game, data) => Object.assign(game, { moves: data }), moves);
  await page.reload();
  await expectPieces(page, LONG.slice(0, halfMoves).join(' '));
}

/** Plays the next move of the long game. */
async function goOn(page: Page, halfMoves: number): Promise<void> {
  const chess = new Chess();
  for (const san of LONG.slice(0, halfMoves)) chess.move(san);
  const { from, to } = chess.move(LONG[halfMoves] ?? '');
  await drag(page, from, to);
}

test('has a column for each side, with your name and the name of the bot', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('.heads')).toHaveText('WhiteYouBlackEasy bot');
  await expectRows(page, ['1 _']);
});

test('has White on the left also when you play Black', async ({ page }) => {
  await openGame(page, 'e4', { you: 'Black' });
  await expect(page.locator('.heads')).toHaveText('WhiteEasy botBlackYou');
  await expectRows(page, ['1 e4* _']);
});

test('grows with every move, and shows which move was the last one', async ({ page }) => {
  await openGame(page, '', { next: 'e4 e5 Nf3 Nc6' });
  await drag(page, 'e2', 'e4');
  await expectRows(page, ['1 e4* _']);
  await expectRows(page, ['1 e4 e5*', '2 _']);
  await drag(page, 'g1', 'f3');
  await expectRows(page, ['1 e4 e5', '2 Nf3 Nc6*', '3 _']);
});

test('goes back with undo, starts again with a new game, and is there after a refresh', async ({ page }) => {
  await openGame(page, 'e4 e5 Nf3 Nc6');
  await expectRows(page, ['1 e4 e5', '2 Nf3 Nc6*', '3 _']);
  await page.reload();
  await expectRows(page, ['1 e4 e5', '2 Nf3 Nc6*', '3 _']);
  await button(page, 'Undo move').click();
  await expectRows(page, ['1 e4 e5*', '2 _']);
  await button(page, 'Restart').click();
  await button(page, 'Restart game').click();
  await expectRows(page, ['1 _']);
});

test('has no place for a next move once the game is over, and the result stands above it', async ({ page }) => {
  await openGame(page, 'f3 e5 g4 Qh4#');
  await expectRows(page, ['1 f3 e5', '2 g4 Qh4#*']);
  const [result, moves] = [await page.locator('.notice').boundingBox(), await list(page).boundingBox()];
  expect((result?.y ?? 0) + (result?.height ?? 0)).toBeLessThanOrEqual(moves?.y ?? 0);
});

test('in a long game the newest move is always in view, also after you looked back', async ({ page }) => {
  await openLongGame(page, 80);
  expect((await seen(page)).numbers.at(-1)).toBe(41);
  // Fewer rows fit into a lower window. (Opera GX ignores the simulated wheel until the size of the window has changed.)
  await page.setViewportSize({ width: 1366, height: 650 });
  await expect.poll(async () => (await seen(page)).numbers.at(-1)).toBe(41);
  await list(page).hover();
  await page.mouse.wheel(0, -5000);
  await expect.poll(async () => (await seen(page)).numbers[0]).toBe(1);
  await goOn(page, 80);
  await expect.poll(async () => (await seen(page)).numbers.at(-1)).toBe(42);
});

for (const look of ['Light', 'Dark']) {
  test(`is easy to read in the ${look.toLowerCase()} look`, async ({ page }) => {
    await openGame(page, 'e4 e5');
    await page.getByRole('radio', { name: look }).check();
    expect((await textContrast(page)).unreadable).toEqual([]);
  });
}

for (const [name, width, height, least] of [
  ['full HD screen', 1920, 960, 15],
  ['laptop', 1366, 650, 9],
  ['tablet held sideways', 1024, 768, 10],
  ['tablet held upright', 768, 1024, 3],
] as const) {
  test(`shows only whole rows on a ${name}, and the board stays where it is when the game ends`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openLongGame(page, 98);
    const during = await seen(page);
    expect(during.cut).toBe(0);
    expect(during.numbers.at(-1)).toBe(50);
    expect(during.numbers.length).toBeGreaterThanOrEqual(least);
    await expect(page.locator('.side .sheet')).toBeInViewport({ ratio: 1 });
    const before = await centre(page, 'e4');

    await goOn(page, 98);
    await expect(page.getByRole('heading', { name: 'Draw' })).toBeVisible();
    await expect(page.locator('.result')).toBeInViewport({ ratio: 1 });
    await expect.poll(async () => (await seen(page)).numbers.at(-1)).toBe(50);
    const after = await seen(page);
    expect(after.cut).toBe(0);
    await expect(page.locator('.side .sheet')).toBeInViewport({ ratio: 1 });
    expect(await centre(page, 'e4')).toEqual(before);
  });

  test(`fills the paper with empty rows on a ${name} when the game begins`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page);
    const { numbers, cut } = await seen(page);
    expect(cut).toBe(0);
    expect(numbers.length).toBeGreaterThanOrEqual(least);
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });
}
