import type { Page } from '@playwright/test';
import { Chess } from 'chess.js';
import type { FinishedGame } from '../../src/core/types.ts';
import { GAMES } from '../core/games.ts';
import { finishedGame } from '../core/records.ts';
import { brokenLines, expect, overflow, test } from './helpers/app.ts';
import { centre, drag, expectPieces, lift, openGame, square, startGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';
import { openOldVersion, storedGame, storedHistory } from './helpers/stored.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const link = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name, exact: true });
const menu = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true });
const rows = (page: Page) => page.getByRole('table').locator('tbody tr');
const yourMove = (page: Page) => page.getByText('Your move', { exact: true });

/** What the rows say, from the points to the date. */
const listed = (page: Page) =>
  rows(page).evaluateAll((all) =>
    all.map((row) =>
      [...(row as HTMLTableRowElement).cells]
        .slice(1, 6)
        // biome-ignore lint/performance/useDomNodeTextContent: the words of a cell stand in blocks of their own
        .map((cell) => cell.innerText.replace(/\s+/g, ' '))
        .join(', '),
    ),
  );
const expectListed = (page: Page, expected: string[]) => expect.poll(() => listed(page)).toEqual(expected);

const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function resign(page: Page): Promise<void> {
  await button(page, 'Resign').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Resign' }).click();
}

/** Opens the history of someone who has played these games. */
async function openHistory(page: Page, games: FinishedGame[]): Promise<void> {
  await page.goto('/');
  await expect(heading(page, 'New game')).toBeVisible();
  await storedHistory(page, games);
  await page.reload();
  await menu(page, 'History').click();
  await expect(rows(page).first()).toBeVisible();
}

test.describe('which games are in it', () => {
  test('none until one has ended', async ({ page }) => {
    await page.goto('/');
    await menu(page, 'History').click();
    await expect(heading(page, 'Game history')).toBeVisible();
    await expect(heading(page, 'No finished games yet')).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await link(page, 'New game').click();
    await expect(heading(page, 'New game')).toBeVisible();
    await expect(heading(page, 'Game history')).toBeHidden();
  });

  test('not the one that you are still playing', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await menu(page, 'History').click();
    await expect(heading(page, 'No finished games yet')).toBeVisible();
    await link(page, 'Keep playing').click();
    await expectPieces(page, 'e4 e5');
    await expect(yourMove(page)).toBeVisible();
  });

  test('every game that has ended, the newest first, also after a refresh', async ({ page }) => {
    await openGame(page, GAMES.blackMates);
    await menu(page, 'History').click();
    await expectListed(page, [`0 Lost Checkmate, White, Easy, 2, ${today}`]);
    await menu(page, 'Play').click();
    await button(page, 'Restart').click();
    await drag(page, 'f2', 'f3');
    await expect(yourMove(page)).toBeVisible();
    await resign(page);
    await menu(page, 'History').click();
    const both = [`0 Lost You resigned, White, Easy, 1, ${today}`, `0 Lost Checkmate, White, Easy, 2, ${today}`];
    await expectListed(page, both);
    await page.reload();
    await expectListed(page, both);
  });

  test('not a game that you gave up for a new one', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await button(page, 'Restart').click();
    await button(page, 'Restart game').click();
    await drag(page, 'e2', 'e4');
    await expect(yourMove(page)).toBeVisible();
    await button(page, 'New game').click();
    await startGame(page, { you: 'White', level: 'Easy' });
    await menu(page, 'History').click();
    await expect(heading(page, 'No finished games yet')).toBeVisible();
  });

  test('a game that you opened again keeps its first result until it has ended again', async ({ page }) => {
    await openGame(page, GAMES.blackMates);
    await button(page, 'Undo move').click();
    await expect(yourMove(page)).toBeVisible();
    await menu(page, 'History').click();
    await expectListed(page, [`0 Lost Checkmate, White, Easy, 2, ${today}`]);
    await menu(page, 'Play').click();
    await resign(page);
    await menu(page, 'History').click();
    await expectListed(page, [`0 Lost You resigned, White, Easy, 1, ${today}`]);
    const [game] = await storedHistory(page);
    expect(game?.takenBack).toMatchObject([
      { ending: { reason: 'checkmate' }, moves: [{ san: 'g4' }, { san: 'Qh4#' }] },
    ]);
  });
});

test('names every way a game can end, seen from your side', async ({ page }) => {
  const day = (date: number) => Date.UTC(2026, 11, date, 12);
  await openHistory(page, [
    finishedGame(GAMES.whiteMates, { startedAt: day(9), level: 'hard' }),
    finishedGame(GAMES.blackMates, { startedAt: day(8), you: 'b' }),
    finishedGame('e4 e5 Nf3', { startedAt: day(7), you: 'b', level: 'medium' }),
    finishedGame(GAMES.stalemate, { startedAt: day(6) }),
    finishedGame(GAMES.insufficient, { startedAt: day(5) }),
    finishedGame(GAMES.threefold, { startedAt: day(4) }),
    finishedGame(GAMES.fifty, { startedAt: day(3) }),
  ]);
  await expectListed(page, [
    '1 Won Checkmate, White, Hard, 4, 9 Dec 2026',
    '1 Won Checkmate, Black, Easy, 2, 8 Dec 2026',
    '0 Lost You resigned, Black, Medium, 2, 7 Dec 2026',
    '½ Draw Stalemate, White, Easy, 10, 6 Dec 2026',
    `½ Draw Too few pieces, White, Easy, ${Math.ceil(GAMES.insufficient.split(' ').length / 2)}, 5 Dec 2026`,
    '½ Draw Repeated position, White, Easy, 4, 4 Dec 2026',
    '½ Draw 50-move rule, White, Easy, 50, 3 Dec 2026',
  ]);
});

for (const you of ['w', 'b'] as const) {
  test(`draws the final position with ${you === 'w' ? 'White' : 'Black'} at the bottom`, async ({ page }) => {
    await openHistory(page, [finishedGame(GAMES.whiteMates, { you })]);
    const drawn = await page.getByRole('img', { name: 'Final position' }).evaluate((board) => {
      // The hidden board of the game still has every piece. It says which picture is which.
      const known = [...document.querySelectorAll<HTMLElement>('[data-piece]')];
      const names = new Map(known.map((piece) => [piece.querySelector('img')?.src, piece.dataset.piece]));
      const { left, top, width } = board.getBoundingClientRect();
      const squares = Array(64).fill('');
      for (const piece of board.querySelectorAll('img')) {
        const box = piece.getBoundingClientRect();
        const [x, y] = [box.left + box.width / 2 - left, box.top + box.height / 2 - top];
        squares[Math.floor((y / width) * 8) * 8 + Math.floor((x / width) * 8)] += names.get(piece.src) ?? '?';
      }
      return squares.join();
    });
    const chess = new Chess();
    for (const san of GAMES.whiteMates.split(' ')) chess.move(san);
    const expected = chess.board().flatMap((row) => row.map((p) => (p ? p.color + p.type.toUpperCase() : '')));
    expect(drawn).toBe((you === 'w' ? expected : expected.reverse()).join());
  });
}

test.describe('going back and forth', () => {
  test('the menu marks the open page, and the Back button of the browser works', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await expect(menu(page, 'Play')).toHaveAttribute('aria-current', 'page');
    await menu(page, 'History').click();
    await expect(menu(page, 'History')).toHaveAttribute('aria-current', 'page');
    await expect(menu(page, 'Play')).not.toHaveAttribute('aria-current', 'page');
    await page.goBack();
    await expect(menu(page, 'Play')).toHaveAttribute('aria-current', 'page');
    await expectPieces(page, 'e4 e5');
    await page.goForward();
    await expect(heading(page, 'Game history')).toBeVisible();
  });

  test('the game goes on while you look at the history', async ({ page }) => {
    await openGame(page, 'e4 e5', { next: 'Nf3 Nc6 Bc4' });
    await drag(page, 'g1', 'f3');
    await menu(page, 'History').click();
    await expect.poll(async () => (await storedGame(page)).moves.length).toBe(4);
    await menu(page, 'Play').click();
    await expectPieces(page, 'e4 e5 Nf3 Nc6');
    await expect(yourMove(page)).toBeVisible();
    await drag(page, 'f1', 'c4');
    await expectPieces(page, 'e4 e5 Nf3 Nc6 Bc4');
  });

  test('a game that ends while you look at the history appears there', async ({ page }) => {
    await openGame(page, 'f3 e5', { next: 'g4 Qh4#' });
    await drag(page, 'g2', 'g4');
    await menu(page, 'History').click();
    await expect(heading(page, 'No finished games yet')).toBeVisible();
    await expectListed(page, [`0 Lost Checkmate, White, Easy, 2, ${today}`]);
  });

  test('a piece in your hand is back on its square when you return', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await lift(page, 'g1', await centre(page, 'g4'));
    // As with the Back button on some mice.
    await page.evaluate(() => {
      location.hash = '#history';
    });
    await expect(heading(page, 'Game history')).toBeVisible();
    await page.mouse.up();
    await menu(page, 'Play').click();
    await expectPieces(page, 'e4 e5');
    await drag(page, 'g1', 'f3');
    await expectPieces(page, 'e4 e5 Nf3');
  });

  test('what you have chosen for a new game is still chosen', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'Black' }).check();
    await page.getByRole('radio', { name: 'Hard' }).check();
    await menu(page, 'History').click();
    await expect(heading(page, 'Game history')).toBeVisible();
    await menu(page, 'Play').click();
    await expect(page.getByRole('radio', { name: 'Black' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Hard' })).toBeChecked();
  });
});

/** One short game on every day of the year, from the first of January. */
const daily = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    finishedGame('e4 e5 Nf3', { startedAt: Date.UTC(2026, 0, 1, 12) + i * 86_400_000 }),
  );

test('a long history is drawn bit by bit while you scroll', async ({ page }) => {
  await openHistory(page, daily(130));
  expect(await rows(page).count()).toBeLessThan(60);
  await expect(rows(page).first()).toContainText('10 May 2026');
  for (let i = 0; i < 6; i++) {
    await rows(page).last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
  }
  await expect(rows(page)).toHaveCount(130);
  await expect(rows(page).last()).toContainText('1 Jan 2026');
});

test('you find the history again where you left it', async ({ page }) => {
  await openHistory(page, daily(30));
  await rows(page).nth(20).scrollIntoViewIfNeeded();
  const place = () => rows(page).nth(20).boundingBox();
  const before = await place();
  await menu(page, 'Play').click();
  await expect(heading(page, 'New game')).toBeVisible();
  await menu(page, 'History').click();
  await expect(rows(page).nth(20)).toBeInViewport();
  expect(await place()).toEqual(before);
});

test('the keyboard works at once in the screen that you open', async ({ page }) => {
  await openHistory(page, daily(30));
  await page.keyboard.press('PageDown');
  await expect(rows(page).first()).not.toBeInViewport();
  await menu(page, 'Play').click();
  await expect(heading(page, 'New game')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(square(page, 'e2')).toBeFocused();
});

test.describe('games from before there was a history', () => {
  /** What milestones 6 to 9 stored. */
  const old = (game: string, hasEnded: boolean) => {
    const { profile, endedAt, ending, ...rest } = finishedGame(game, { startedAt: Date.UTC(2026, 11, 27, 12) });
    return { ...rest, ending: hasEnded ? ending : null, version: 1 };
  };

  test('the one that was running goes on', async ({ page, context }) => {
    await (await openOldVersion(context, old('e4 e5 Nf3 Nc6', false))).close();
    await page.goto('/');
    await expectPieces(page, 'e4 e5 Nf3 Nc6');
    await button(page, 'Undo move').click();
    await expectPieces(page, 'e4 e5');
    await menu(page, 'History').click();
    await expect(heading(page, 'No finished games yet')).toBeVisible();
  });

  test('the last one that had ended is the first in the history', async ({ page, context }) => {
    await (await openOldVersion(context, old(GAMES.blackMates, true))).close();
    await page.goto('/');
    await expect(heading(page, 'You lost')).toBeVisible();
    await menu(page, 'History').click();
    await expectListed(page, ['0 Lost Checkmate, White, Easy, 2, 27 Dec 2026']);
  });

  test('a damaged one does not keep the app from working', async ({ page, context, quiet }) => {
    quiet.allow(/could not be opened/);
    await (await openOldVersion(context, { version: 1, level: 'easy' })).close();
    await openGame(page, GAMES.blackMates);
    await menu(page, 'History').click();
    await expectListed(page, [`0 Lost Checkmate, White, Easy, 2, ${today}`]);
  });

  test('a tab that still has the old version has to be closed first, and the app says so', async ({
    page,
    context,
  }) => {
    const before = await openOldVersion(context, old('e4 e5', false));
    await page.goto('/');
    await expect(heading(page, 'Close the other tab first')).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await before.close();
    await expectPieces(page, 'e4 e5');
    await expect(menu(page, 'History')).toBeVisible();
  });
});

test('says so when the browser does not let the app read its games', async ({ page, quiet }) => {
  quiet.allow(/could not be (opened|saved|read)/);
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('The request was denied.', 'SecurityError');
    };
  });
  await openGame(page, GAMES.blackMates);
  await expect(page.getByText('This browser can’t save your game, so it isn’t in the history.')).toBeVisible();
  await menu(page, 'History').click();
  await expect(heading(page, 'Your games can’t be shown')).toBeVisible();
  await expect(heading(page, 'No finished games yet')).toHaveCount(0);
});

const SAMPLES = [
  finishedGame(GAMES.whiteMates),
  finishedGame(GAMES.threefold, { you: 'b', level: 'medium' }),
  finishedGame('e4 e5', { level: 'medium', startedAt: Date.UTC(2026, 11, 28, 12) }),
];

for (const look of ['Light', 'Dark']) {
  test(`is easy to read in the ${look.toLowerCase()} look, with and without games`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: look }).check();
    await menu(page, 'History').click();
    await expect(heading(page, 'No finished games yet')).toBeVisible();
    expect((await textContrast(page)).unreadable).toEqual([]);
    await storedHistory(page, SAMPLES);
    await page.reload();
    await expect(rows(page)).toHaveCount(3);
    const { measured, unreadable } = await textContrast(page);
    expect(measured).toBeGreaterThan(25);
    expect(unreadable).toEqual([]);
  });
}

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['window with little room beside the menu', 901, 700],
  ['tablet held upright', 768, 1024],
] as const) {
  test(`fits on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openHistory(page, SAMPLES);
    const buttons = ['Back up games', 'Restore backup'].map((name) => button(page, name));
    const links = ['Play', 'History'].map((name) => menu(page, name));
    for (const part of [heading(page, 'Game history'), ...links, ...buttons, rows(page).first()])
      await expect(part).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeInViewport({ ratio: 1 });
    expect(await overflow(page)).toEqual([0, 0]);
    expect(await brokenLines(page.locator('th, td:nth-child(n + 3):not(:last-child), .btn'))).toEqual([]);
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll('.stage, .history *, .rail *')]
        .filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1)
        .map((e) => `${e.tagName}.${e.className}: ${e.scrollWidth} in ${e.clientWidth}`),
    );
    expect(cut).toEqual([]);
  });
}
