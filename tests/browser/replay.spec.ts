import type { Page } from '@playwright/test';
import type { FinishedGame } from '../../src/core/types.ts';
import { GAMES } from '../core/games.ts';
import { finishedGame } from '../core/records.ts';
import { brokenLines, expect, overflow, test } from './helpers/app.ts';
import { centre, drag, expectPieces, openGame, square } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';
import { storedGame, storedHistory } from './helpers/stored.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const link = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name, exact: true });
const menu = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true });
const moves = (page: Page) => page.getByRole('list', { name: 'Moves' });
const chosen = (page: Page) => moves(page).locator('[aria-current]');
const STEPS = ['First position', 'Previous move', 'Next move', 'Last move'];

/** Has everything that moves more than one piece: en passant, a promotion with a capture, and both kinds of castling. */
const SPECIAL = 'e4 d5 e5 f5 exf6 Nc6 fxg7 Be6 gxh8=Q Qd7 Nf3 O-O-O Be2 Nf6 O-O Kb8';
const first = (game: string, count: number) => game.split(' ').slice(0, count).join(' ');

/** Opens the replay of a game the way you do, from its line in the history. */
async function openReplay(page: Page, game: FinishedGame, others: FinishedGame[] = []): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(heading(page, 'New game')).toBeVisible();
  await storedHistory(page, [game, ...others]);
  await page.reload();
  await menu(page, 'History').click();
  await link(page, 'Replay').first().click();
  await expectPieces(page, game.moves.map(({ san }) => san).join(' '));
}

/** The points beside the names, from the top to the bottom, and the kings that lie on their side. */
const outcome = (page: Page) =>
  page
    .locator('.boardside')
    .evaluateAll((all) =>
      all
        .filter((side) => side.checkVisibility())
        .flatMap((side) => [
          ...[...side.querySelectorAll('.point')].map((point) => point.lastChild?.textContent),
          ...[...side.querySelectorAll<HTMLElement>('[data-fallen]')].map((king) => king.dataset.piece),
        ]),
    );

test('begins at the end of the game, with the result and without the evaluation bar', async ({ page }) => {
  await openReplay(page, finishedGame(GAMES.whiteMates, { level: 'hard', startedAt: Date.UTC(2026, 11, 3, 12) }));
  await expect(heading(page, 'You won')).toBeVisible();
  const facts = await page.locator('.result dd').filter({ visible: true }).allTextContents();
  expect(facts).toEqual(['White', 'Hard bot', '4', '3 Dec 2026']);
  await expect(page.getByRole('meter')).toHaveCount(0);
  await expect(page.locator('.strip').filter({ visible: true }).first()).toContainText('Hard bot');
  await expect(chosen(page)).toHaveText('Qxf7#');
  await expect(menu(page, 'History')).toHaveAttribute('aria-current', 'page');
});

test('goes through the game with the buttons, also when more than one piece moves', async ({ page }) => {
  await openReplay(page, finishedGame(SPECIAL));
  const count = SPECIAL.split(' ').length;
  for (let left = count - 1; left >= 0; left--) {
    await button(page, 'Previous move').click();
    await expectPieces(page, first(SPECIAL, left));
    await expect(chosen(page)).toHaveText(left ? [SPECIAL.split(' ')[left - 1] ?? ''] : []);
  }
  for (let played = 1; played <= count; played++) {
    await button(page, 'Next move').click();
    await expectPieces(page, first(SPECIAL, played));
  }
  await button(page, 'First position').click();
  await expectPieces(page, '');
  await button(page, 'Last move').click();
  await expectPieces(page, SPECIAL);
});

test('the buttons that lead nowhere say so, and keep the focus', async ({ page }) => {
  await openReplay(page, finishedGame(GAMES.blackMates));
  const off = () =>
    page
      .getByRole('button', { disabled: true })
      .evaluateAll((all) => all.flatMap((e) => (e.matches('.btn') ? e.getAttribute('aria-label') : [])));
  expect(await off()).toEqual(['Next move', 'Last move']);
  await button(page, 'First position').click();
  await expect.poll(off).toEqual(['First position', 'Previous move']);
  await expect(button(page, 'First position')).toBeFocused();
  await button(page, 'Next move').click();
  await expect.poll(off).toEqual([]);
});

test('goes through the game with the arrow keys, Home and End', async ({ page }) => {
  await openReplay(page, finishedGame(SPECIAL));
  const count = SPECIAL.split(' ').length;
  for (const [key, played] of [
    ['ArrowRight', count],
    ['ArrowLeft', count - 1],
    ['ArrowLeft', count - 2],
    ['ArrowRight', count - 1],
    ['Home', 0],
    ['ArrowLeft', 0],
    ['ArrowRight', 1],
    ['End', count],
  ] as const) {
    await page.keyboard.press(key);
    await expectPieces(page, first(SPECIAL, played));
  }
});

test('the arrow keys still do their own work in the look option and in the browser', async ({ page }) => {
  await openReplay(page, finishedGame(SPECIAL));
  await page.getByRole('radio', { name: 'Light' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await expectPieces(page, SPECIAL);
  // Alt with the left arrow is the Back button of the browser. The test browser does not go back, but nothing may move.
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForTimeout(100);
  await expect(chosen(page).or(heading(page, 'Game history'))).toHaveText(/Kb8|Game history/);
});

test('a click on a move shows the position after it, and the keys go on from there', async ({ page }) => {
  await openReplay(page, finishedGame(SPECIAL));
  await moves(page).getByRole('button', { name: 'gxh8=Q' }).click();
  await expectPieces(page, first(SPECIAL, 9));
  await expect(chosen(page)).toHaveText('gxh8=Q');
  await page.keyboard.press('ArrowRight');
  await expectPieces(page, first(SPECIAL, 10));
  await expect(chosen(page)).toBeFocused();
});

test('the points and the fallen king belong to the final position only', async ({ page }) => {
  await openReplay(page, finishedGame(GAMES.whiteMates));
  await expect.poll(() => outcome(page)).toEqual(['0', '1', 'bK']);
  await button(page, 'Previous move').click();
  await expect.poll(() => outcome(page)).toEqual([]);
  await button(page, 'Next move').click();
  await expect.poll(() => outcome(page)).toEqual(['0', '1', 'bK']);
});

test('you see the game from your side', async ({ page }) => {
  await openReplay(page, finishedGame(GAMES.blackMates, { you: 'b' }));
  await expect(page.locator('.strip').filter({ visible: true }).last()).toContainText('playing Black');
  expect((await centre(page, 'h1')).x).toBeLessThan((await centre(page, 'a1')).x);
  expect((await centre(page, 'h1')).y).toBeLessThan((await centre(page, 'h8')).y);
});

test('nothing can be moved, and the board is no stop for the keyboard', async ({ page }) => {
  await openReplay(page, finishedGame('e4 e5 Nf3 Nc6'));
  await drag(page, 'f1', 'b5');
  await square(page, 'f1').click({ force: true });
  await square(page, 'b5').click({ force: true });
  await expectPieces(page, 'e4 e5 Nf3 Nc6');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-square]:focus')).toHaveCount(0);
});

test('Replay after a game opens that game, and the game itself stays as it is', async ({ page }) => {
  await openGame(page, GAMES.blackMates);
  await link(page, 'Replay').click();
  await expect(chosen(page)).toHaveText('Qh4#');
  await button(page, 'First position').click();
  await expectPieces(page, '');
  await menu(page, 'Play').click();
  await expectPieces(page, GAMES.blackMates);
  await button(page, 'Undo move').click();
  await expectPieces(page, 'f3 e5');
  expect((await storedHistory(page))[0]?.moves).toHaveLength(4);
});

test('there is no Replay during a game, or when the game could not be saved', async ({ page, quiet }) => {
  quiet.allow(/could not be (opened|saved|read)/);
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('The request was denied.', 'SecurityError');
    };
  });
  await openGame(page, 'f3 e5', { next: 'g4 Qh4#' });
  await expect(link(page, 'Replay')).toHaveCount(0);
  await drag(page, 'g2', 'g4');
  await expect(heading(page, 'You lost')).toBeVisible();
  await expect(link(page, 'Replay')).toHaveCount(0);
});

test('Back to history shows the list where you left it, and the keyboard goes on there', async ({ page }) => {
  const day = (n: number) => Date.UTC(2026, 0, n, 12);
  const others = Array.from({ length: 30 }, (_, i) => finishedGame('e4 e5 Nf3', { startedAt: day(i + 1) }));
  await openReplay(page, finishedGame(GAMES.blackMates, { startedAt: day(50) }), others);
  await link(page, 'Back to history').click();
  const row = page.getByRole('row').nth(20);
  const replay = row.getByRole('link', { name: 'Replay' });
  await replay.scrollIntoViewIfNeeded();
  const before = await row.boundingBox();
  await replay.focus();
  await page.keyboard.press('Enter');
  await expect(chosen(page)).toHaveText('Nf3');
  await link(page, 'Back to history').press('Enter');
  await expect(replay).toBeFocused();
  expect(await row.boundingBox()).toEqual(before);
});

test('has an address of its own: a refresh stays there, and Back leads to the list', async ({ page }) => {
  await openReplay(page, finishedGame(SPECIAL));
  await page.reload();
  await expectPieces(page, SPECIAL);
  await page.goBack();
  await expect(heading(page, 'Game history')).toBeVisible();
  await page.goForward();
  await expectPieces(page, SPECIAL);
});

test('the address of a game that is not here leads to the history', async ({ page }) => {
  await page.goto('/#history/not-here');
  await expect(heading(page, 'Game history')).toBeVisible();
  await expect(page).toHaveURL(/#history$/);
});

test('looking at an old game does not touch the one that you are playing', async ({ page }) => {
  await openGame(page, 'e4 e5');
  await storedHistory(page, [finishedGame(SPECIAL)]);
  await page.reload();
  await menu(page, 'History').click();
  await link(page, 'Replay').click();
  await expectPieces(page, SPECIAL);
  await button(page, 'First position').click();
  await menu(page, 'Play').click();
  await expectPieces(page, 'e4 e5');
  expect((await storedGame(page)).moves).toHaveLength(2);
});

for (const look of ['Light', 'Dark']) {
  test(`is easy to read in the ${look.toLowerCase()} look`, async ({ page }) => {
    await openReplay(page, finishedGame(SPECIAL));
    await page.getByRole('radio', { name: look }).check();
    await button(page, 'Previous move').hover();
    const { measured, unreadable } = await textContrast(page);
    expect(measured).toBeGreaterThan(40);
    expect(unreadable).toEqual([]);
  });
}

for (const [name, width, height] of [
  ['full HD screen', 1920, 960],
  ['laptop', 1366, 650],
  ['tablet held sideways', 1024, 768],
  ['tablet held upright', 768, 1024],
] as const) {
  test(`fits on a ${name}, and the chosen move is always in view between whole rows`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openReplay(page, finishedGame(GAMES.fifty));
    const parts = [
      page.getByRole('group', { name: 'Chessboard' }),
      page.locator('.side .sheet').filter({ visible: true }),
      page.locator('.result').filter({ visible: true }),
      link(page, 'Back to history'),
      button(page, 'Export PGN'),
      ...STEPS.map((step) => button(page, step)),
    ];
    const before = await centre(page, 'e4');
    const steps = [...Array(12).fill('ArrowLeft'), 'Home', ...Array(12).fill('ArrowRight'), 'End'];
    for (const [i, key] of steps.entries()) {
      await page.keyboard.press(key);
      if (i % 4 && key.startsWith('Arrow')) continue;
      const cut = await moves(page).evaluate((list) => {
        const view = list.getBoundingClientRect();
        const row = (list.querySelector('[aria-current]') ?? list.querySelector('.mv'))?.closest('li');
        const { top, bottom, height } = row?.getBoundingClientRect() ?? new DOMRect();
        const inView = top >= view.top - 0.5 && bottom <= view.bottom + 0.5;
        return inView ? Math.round(((top - view.top) % height) * 10) % Math.round(height * 10) : 'out of view';
      });
      expect(cut).toBe(0);
    }
    for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
    expect(await centre(page, 'e4')).toEqual(before);
    expect(await overflow(page)).toEqual([0, 0]);
    expect(await brokenLines(page.locator('.result dt, .result dd, .btn'))).toEqual([]);
    const wide = await page
      .locator('.stage, .play *')
      .evaluateAll((all) =>
        all
          .filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1)
          .map((e) => `${e.tagName}.${e.className}: ${e.scrollWidth} in ${e.clientWidth}`),
      );
    expect(wide).toEqual([]);
  });
}
