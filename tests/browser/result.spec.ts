import type { Page } from '@playwright/test';
import { GAMES } from '../core/games.ts';
import { expect, test } from './helpers/app.ts';
import { centre, drag, expectPieces, openGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';
import { storedGame } from './helpers/stored.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const result = (page: Page) => page.locator('.result');

/** Everything the result says, in the order it is read. */
const facts = (page: Page) =>
  result(page).evaluate((block) => [...block.querySelectorAll('h1, .score, p, dt, dd')].map((e) => e.textContent));

/** The score beside the names: the bot above the board, you below it. */
const points = (page: Page) => page.locator('.strip .point').allTextContents();

/** The kings that lie on their side. */
const fallen = (page: Page) =>
  page.locator('[data-piece]').evaluateAll((pieces) =>
    pieces.flatMap((piece) => {
      const { rotate } = getComputedStyle(piece.querySelector('img') as Element);
      return Number.parseFloat(rotate) > 45 ? piece.getAttribute('data-piece') : [];
    }),
  );
const expectFallen = (page: Page, kings: string[]) => expect.poll(() => fallen(page)).toEqual(kings);

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function resign(page: Page): Promise<void> {
  await button(page, 'Resign').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Resign' }).click();
}

for (const { name, game, you, head, score, why, colour, moves, boxes, down } of [
  {
    name: 'a win with White',
    game: GAMES.whiteMates,
    you: 'White',
    head: 'You won',
    score: '1–0',
    why: 'Checkmate on move 4',
    colour: 'White',
    moves: '4',
    boxes: ['Score: 0', 'Score: 1'],
    down: ['bK'],
  },
  {
    name: 'a win with Black',
    game: GAMES.blackMates,
    you: 'Black',
    head: 'You won',
    score: '0–1',
    why: 'Checkmate on move 2',
    colour: 'Black',
    moves: '2',
    boxes: ['Score: 0', 'Score: 1'],
    down: ['wK'],
  },
  {
    name: 'a loss',
    game: GAMES.blackMates,
    you: 'White',
    head: 'You lost',
    score: '0–1',
    why: 'Checkmate on move 2',
    colour: 'White',
    moves: '2',
    boxes: ['Score: 1', 'Score: 0'],
    down: ['wK'],
  },
  {
    name: 'a draw',
    game: GAMES.stalemate,
    you: 'White',
    head: 'Draw',
    score: '½–½',
    why: 'Stalemate: no legal move left',
    colour: 'White',
    moves: '10',
    boxes: ['Score: ½', 'Score: ½'],
    down: [],
  },
] as const) {
  test(`${name} shows the score, the reason and the facts of the game`, async ({ page }) => {
    await openGame(page, game, { you });
    const expected = [head, score, why, 'You played', colour, 'Opponent', 'Easy bot', 'Moves', moves, 'Date', today()];
    expect(await facts(page)).toEqual(expected);
    expect(await points(page)).toEqual(boxes);
    await expectFallen(page, [...down]);
  });
}

test('resigning lays your own king down, and counts as a loss', async ({ page }) => {
  await openGame(page, 'e4 e5 Nf3', { you: 'Black' });
  await expectFallen(page, []);
  expect(await points(page)).toEqual([]);
  await expect(result(page)).toHaveCount(0);
  await resign(page);
  expect((await facts(page)).slice(0, 5)).toEqual([
    'You lost',
    '1–0',
    'You resigned after 2 moves',
    'You played',
    'Black',
  ]);
  expect(await points(page)).toEqual(['Score: 1', 'Score: 0']);
  await expectFallen(page, ['bK']);
});

test('the result is the same after a refresh, with the day on which the game began', async ({ page }) => {
  await openGame(page, GAMES.blackMates);
  await expect.poll(async () => (await storedGame(page)).ending).not.toBeNull();
  await storedGame(page, (game, startedAt) => Object.assign(game, { startedAt }), new Date(2026, 4, 9, 22).getTime());
  await page.reload();
  await expect(result(page)).toBeVisible();
  expect((await facts(page)).slice(0, 3)).toEqual(['You lost', '0–1', 'Checkmate on move 2']);
  expect((await facts(page)).at(-1)).toBe('9 May 2026');
  await expectFallen(page, ['wK']);
});

for (const next of ['Undo move', 'Restart']) {
  test(`${next} clears the result, and the king stands again`, async ({ page }) => {
    await openGame(page, GAMES.blackMates);
    await expectFallen(page, ['wK']);
    await button(page, next).click();
    await expect(result(page)).toHaveCount(0);
    expect(await points(page)).toEqual([]);
    await expectFallen(page, []);
    await expectPieces(page, next === 'Restart' ? '' : 'f3 e5');
  });
}

for (const look of ['Light', 'Dark']) {
  test(`the result is easy to read in the ${look.toLowerCase()} look`, async ({ page }) => {
    await openGame(page, GAMES.whiteMates);
    await page.getByRole('radio', { name: look }).check();
    await expect(result(page)).toBeVisible();
    expect((await textContrast(page)).unreadable).toEqual([]);
  });
}

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['tablet held upright', 768, 1024],
] as const) {
  test(`the whole result fits on a ${name}, and the board stays where it is`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // One of the longest reasons.
    await openGame(page, GAMES.threefold.split(' ').slice(0, 6).join(' '), { next: 'Ng1 Ng8' });
    const before = await centre(page, 'e4');
    await drag(page, 'f3', 'g1');
    await expect(result(page)).toBeVisible();
    await expect(result(page)).toBeInViewport({ ratio: 1 });
    expect(await centre(page, 'e4')).toEqual(before);
    const cut = await page
      .locator('.sheet, .result, .result *, .strip, .strip *')
      .evaluateAll((all) =>
        all
          .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !e.matches('.vh'))
          .map((e) => e.className || e.tagName),
      );
    expect(cut).toEqual([]);
  });
}
