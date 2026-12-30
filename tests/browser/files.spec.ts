import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { Chess } from 'chess.js';
import type { FinishedGame } from '../../src/core/types.ts';
import { GAMES } from '../core/games.ts';
import { finishedGame } from '../core/records.ts';
import { brokenLines, expect, test } from './helpers/app.ts';
import { expectPieces, openGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';
import { storedGame, storedHistory } from './helpers/stored.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const menu = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true });
const rows = (page: Page) => page.getByRole('table').locator('tbody tr');
const said = (page: Page) => page.locator('.message');

const at = (day: number) => new Date(2026, 11, day, 12).getTime();

/** Opens the history of someone who has played these games. */
async function openHistory(page: Page, games: FinishedGame[]): Promise<void> {
  await page.goto('/#history');
  await expect(heading(page, 'No finished games yet')).toBeVisible();
  if (!games.length) return;
  await storedHistory(page, games);
  await page.reload();
  await expect(rows(page)).toHaveCount(games.length);
}

/** Presses a button that saves a file. */
async function saved(page: Page, press: () => Promise<void>): Promise<{ name: string; path: string; text: string }> {
  const [download] = await Promise.all([page.waitForEvent('download'), press()]);
  const path = await download.path();
  return { name: download.suggestedFilename(), path, text: await readFile(path, 'utf8') };
}

/** Chooses a file for Restore backup. */
async function restore(
  page: Page,
  file: string | { app?: string; games: unknown[] } | { text: string },
): Promise<void> {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button(page, 'Restore backup').click()]);
  if (typeof file === 'string') return chooser.setFiles(file);
  const text = 'text' in file ? file.text : JSON.stringify({ app: 'Personal Chess Academy', ...file });
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}

/** The games in the history, the oldest first. */
async function history(page: Page): Promise<FinishedGame[]> {
  return (await storedHistory(page)).sort((a, b) => a.startedAt - b.startedAt);
}

test('Export PGN in the list saves a file that another chess program can read', async ({ page }) => {
  await openHistory(page, [
    finishedGame(GAMES.whiteMates, { startedAt: at(27), level: 'medium' }),
    finishedGame('e4 e5 Nf3', { startedAt: at(26), you: 'b', level: 'hard' }),
    finishedGame(GAMES.stalemate, { startedAt: at(25) }),
  ]);
  const names = [];
  for (const i of [0, 1, 2]) {
    const { name } = await saved(page, () => rows(page).nth(i).getByRole('button', { name: 'Export PGN' }).click());
    await expect(said(page)).toHaveText(`${name} was sent to your downloads.`);
    names.push(name);
  }
  expect(names).toEqual(['2026-12-27 Medium won.pgn', '2026-12-26 Hard lost.pgn', '2026-12-25 Easy draw.pgn']);

  const { text } = await saved(page, () => rows(page).nth(1).getByRole('button', { name: 'Export PGN' }).click());
  const chess = new Chess();
  chess.loadPgn(text, { strict: true });
  expect(chess.history()).toEqual(['e4', 'e5', 'Nf3']);
  expect(chess.getHeaders()).toMatchObject({ White: 'Hard bot', Black: 'You', Date: '2026.12.26', Result: '1-0' });
});

test('Export PGN in a replay saves the whole game, wherever you are in it', async ({ page }) => {
  await openHistory(page, [finishedGame(GAMES.whiteMates, { startedAt: at(27) })]);
  await page.getByRole('link', { name: 'Replay' }).click();
  await button(page, 'First position').click();
  const { name, text } = await saved(page, () => button(page, 'Export PGN').click());
  expect(name).toBe('2026-12-27 Easy won.pgn');
  expect(text).toContain('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0');
  await expect(said(page)).toHaveText(`${name} was sent to your downloads.`);
  await expectPieces(page, '');
});

test('a backup brings every game back in an empty browser', async ({ page, browser }) => {
  const games = Object.values(GAMES).map((game, i) => finishedGame(game, { startedAt: at(i + 1), level: 'hard' }));
  await openHistory(page, games);
  const { name, path } = await saved(page, () => button(page, 'Back up games').click());
  expect(name).toMatch(/^Chess Academy backup 20\d\d-\d\d-\d\d\.json$/);
  await expect(said(page)).toHaveText(`Your backup with ${games.length} games was sent to your downloads.`);

  const other = await browser.newContext();
  const empty = await other.newPage();
  await openHistory(empty, []);
  await restore(empty, path);
  await expect(said(empty)).toHaveText(`Restored ${games.length} games.`);
  await expect(rows(empty)).toHaveCount(games.length);
  expect(await history(empty)).toEqual(await history(page));
  await empty.reload();
  await empty.getByRole('link', { name: 'Replay' }).last().click();
  await expectPieces(empty, GAMES.whiteMates);
  await other.close();
});

test('restoring adds what is missing, and changes nothing else', async ({ page }) => {
  const [one, two, three] = [1, 2, 3].map((day) => finishedGame('e4 e5', { startedAt: at(day) })) as [
    FinishedGame,
    FinishedGame,
    FinishedGame,
  ];
  await openHistory(page, [one, two]);
  const games = [two, three].map((game) => ({ ...game, version: 2 }));
  await restore(page, { games });
  await expect(said(page)).toHaveText('Restored 1 game. 1 was already here.');
  await expect(rows(page)).toHaveCount(3);
  // The same file again: the browser has to notice that too.
  await restore(page, { games });
  await expect(said(page)).toHaveText('Nothing to restore. Every game in this file is already here.');
  expect((await history(page)).map(({ id }) => id)).toEqual([one.id, two.id, three.id]);
});

test('a broken game does not stop the others, and never the history', async ({ page }) => {
  await openHistory(page, []);
  const good = { ...finishedGame(GAMES.blackMates, { startedAt: at(1) }), version: 2 };
  await restore(page, { games: [{ ...good, id: 'broken', moves: [{ san: {} }] }, good, 'nonsense'] });
  await expect(said(page)).toHaveText('Restored 1 game. 2 could not be read.');
  await expect(rows(page)).toHaveCount(1);
});

test('a file that is not a backup says so, and changes nothing', async ({ page }) => {
  await openHistory(page, [finishedGame('e4 e5')]);
  for (const text of ['[Event "Club"]\n\n1. e4 e5 *', '{"app":"Another app","games":[]}', '']) {
    await restore(page, { text });
    await expect(said(page)).toHaveText('This file isn’t a backup from Personal Chess Academy.');
  }
  await expect(rows(page)).toHaveCount(1);
});

test('without games there is nothing to back up, but you can restore', async ({ page }) => {
  await openHistory(page, []);
  await expect(button(page, 'Back up games')).toBeDisabled();
  await restore(page, { games: [{ ...finishedGame('e4 e5'), version: 2 }] });
  await expect(button(page, 'Back up games')).toBeEnabled();
});

test('the game that you are playing is not in the backup, and a restore does not touch it', async ({ page }) => {
  await openGame(page, 'e4 e5 Nf3 Nc6');
  await menu(page, 'History').click();
  await restore(page, { games: [{ ...finishedGame(GAMES.whiteMates), version: 2 }] });
  await expect(rows(page)).toHaveCount(1);
  const { text } = await saved(page, () => button(page, 'Back up games').click());
  expect(JSON.parse(text).games).toHaveLength(1);
  await menu(page, 'Play').click();
  await expectPieces(page, 'e4 e5 Nf3 Nc6');
  expect((await storedGame(page)).moves).toHaveLength(4);
});

test('says so when the browser does not let the app store games', async ({ page, quiet }) => {
  quiet.allow(/could not be (opened|saved|read|restored)/);
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('The request was denied.', 'SecurityError');
    };
  });
  await page.goto('/#history');
  await expect(heading(page, 'Your games can’t be shown')).toBeVisible();
  await expect(button(page, 'Back up games')).toBeDisabled();
  await restore(page, { games: [{ ...finishedGame('e4 e5'), version: 2 }] });
  await expect(said(page)).toHaveText('This browser can’t save games, so nothing was restored.');
});

test('says so when the backup cannot be made', async ({ page, quiet }) => {
  quiet.allow(/could not be made/);
  await openHistory(page, [finishedGame('e4 e5')]);
  await page.evaluate(() => {
    IDBObjectStore.prototype.getAll = () => {
      throw new DOMException('The disk cannot be read.', 'UnknownError');
    };
  });
  await button(page, 'Back up games').click();
  await expect(said(page)).toHaveText('This browser can’t read your games, so there is no backup.');
});

test('a big backup takes some seconds: the app says so and keeps working', async ({ page }) => {
  await openHistory(page, []);
  const long = finishedGame(GAMES.fifty);
  const games = Array.from({ length: 200 }, (_, i) => ({ ...long, id: `game-${i}`, version: 2 }));
  await restore(page, { games });
  await expect(said(page)).toHaveText('Restoring your games');
  await menu(page, 'Play').click();
  await expect(button(page, 'Start game')).toBeVisible();
  await expect(said(page)).toHaveText('Restoring your games');
  await expect(said(page)).toHaveText('Restored 200 games.');
  await menu(page, 'History').click();
  await expect(rows(page)).toHaveCount(50);
});

test('a message goes away by itself, and the same one can come again', async ({ page }) => {
  await page.clock.install();
  await openHistory(page, [finishedGame('e4 e5')]);
  for (let i = 0; i < 2; i++) {
    await saved(page, () => button(page, 'Export PGN').click());
    await expect(said(page)).toContainText('was sent to your downloads.');
    await expect(said(page)).toHaveCSS('opacity', '1');
    await page.clock.fastForward(4000);
    await expect(said(page)).toContainText('was sent to your downloads.');
    await page.clock.fastForward(4000);
    await expect(said(page)).toHaveText('');
  }
});

test('a message takes one line on a tablet too', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openHistory(page, [finishedGame('e4 e5')]);
  await restore(page, { games: await history(page) });
  await expect(said(page)).toHaveText('Nothing to restore. Every game in this file is already here.');
  await expect(said(page)).toBeInViewport({ ratio: 1 });
  expect(await brokenLines(said(page))).toEqual([]);
});

for (const look of ['Light', 'Dark']) {
  test(`the buttons and the message are easy to read in the ${look.toLowerCase()} look`, async ({ page }) => {
    await openHistory(page, [finishedGame('e4 e5')]);
    await page.getByRole('radio', { name: look }).check();
    await saved(page, () => button(page, 'Export PGN').click());
    await expect(said(page)).toHaveCSS('opacity', '1');
    expect((await textContrast(page)).unreadable).toEqual([]);
  });
}
