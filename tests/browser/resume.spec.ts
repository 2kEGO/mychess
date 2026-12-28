import type { BrowserContext, Page } from '@playwright/test';
import type { GameRecord } from '../../src/core/types.ts';
import { expect, overflow, test } from './helpers/app.ts';
import { drag, expectPieces, openGame, replaceEngine, square, startGame } from './helpers/board.ts';
import { textContrast } from './helpers/contrast.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const yourMove = (page: Page) => page.getByText('Your move', { exact: true });
const thinking = (page: Page) => page.locator('.strip').first().getByText('Thinking', { exact: true });

/** Reads the game that the browser has stored. With `change`, stores it again after that change. */
function storedGame(page: Page, change?: (game: GameRecord) => void): Promise<GameRecord> {
  return page.evaluate(
    (code) =>
      new Promise<GameRecord>((resolve, reject) => {
        const opening = indexedDB.open('personal-chess-academy');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const work = opening.result.transaction('current', 'readwrite');
          const reading = work.objectStore('current').get('game');
          reading.onsuccess = () => {
            if (!code) return;
            new Function('game', `(${code})(game)`)(reading.result);
            work.objectStore('current').put(reading.result, 'game');
          };
          work.oncomplete = () => {
            opening.result.close();
            resolve(reading.result);
          };
        };
      }),
    change?.toString(),
  );
}

test.describe('the game goes on where it was', () => {
  for (const [you, game, before] of [
    ['White', 'e4 e5 Nf3 Nc6', 'e4 e5'],
    ['Black', 'd4 d5 c4', 'd4'],
  ] as const) {
    test(`after refreshing the page, with ${you}`, async ({ page }) => {
      await openGame(page, game, { you });
      await page.reload();
      await expectPieces(page, game);
      await expect(yourMove(page)).toBeVisible();
      await expect(page.locator('.strip').first()).toContainText('Easy bot');
      await expect(page.locator('.strip').last()).toContainText(`playing ${you}`);
      await button(page, 'Undo move').click();
      await expectPieces(page, before);
    });
  }

  test('after refreshing the page while the bot was thinking', async ({ page }) => {
    await openGame(page, 'e4');
    await expect(thinking(page)).toBeVisible();
    await replaceEngine(page, 'e4 e5');
    await page.reload();
    await expectPieces(page, 'e4 e5');
    await expect(yourMove(page)).toBeVisible();
  });

  test('after you went to another page and came back', async ({ page }) => {
    await openGame(page, 'e4 e5', { next: 'Nf3 Nc6' });
    await page.goto('about:blank');
    // The browser still has the page in memory, so it does not load again.
    await page.goBack({ waitUntil: 'commit' });
    await expectPieces(page, 'e4 e5');
    await drag(page, 'g1', 'f3');
    await expectPieces(page, 'e4 e5 Nf3 Nc6');
  });

  test('in a new tab, after the old one was closed right after a move', async ({ page, context }) => {
    await openGame(page, 'e4 e5');
    await square(page, 'g1').click();
    await square(page, 'f3').click();
    await page.close();
    const again = await context.newPage();
    await again.goto('/');
    await expectPieces(again, 'e4 e5 Nf3');
    await expect(thinking(again)).toBeVisible();
  });

  test('after it has ended, so the last move can still be taken back', async ({ page }) => {
    await openGame(page, 'f3 e5 g4 Qh4#');
    await page.reload();
    await expect(heading(page, 'You lost')).toBeVisible();
    await expect(page.getByText('Checkmate on move 2')).toBeVisible();
    await button(page, 'Undo move').click();
    await expectPieces(page, 'f3 e5');
    await page.reload();
    await expectPieces(page, 'f3 e5');
    await expect(yourMove(page)).toBeVisible();
  });

  test('but a game that you resigned stays lost', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await button(page, 'Resign').click();
    await button(page, 'Resign').click();
    await expect(heading(page, 'You lost')).toBeVisible();
    await page.reload();
    await expect(heading(page, 'You lost')).toBeVisible();
    await expect(page.getByText('You resigned after 1 move')).toBeVisible();
    await expect(button(page, 'Undo move')).toHaveCount(0);
  });

  test('without another screen flashing up first', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await page.addInitScript(() => {
      new MutationObserver(() => {
        const other = document.querySelector('.stage h1:not(.play h1), .setup');
        if (other) document.documentElement.dataset.flashed = other.textContent ?? '';
      }).observe(document, { childList: true, subtree: true });
    });
    for (let i = 0; i < 5; i++) {
      await page.reload();
      await expectPieces(page, 'e4 e5');
      expect(await page.locator('html').getAttribute('data-flashed')).toBeNull();
    }
  });

  test('and it is the new one after you started a new game', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await button(page, 'New game').click();
    await startGame(page, { you: 'White', level: 'Hard' });
    await expectPieces(page, '');
    await page.reload();
    await expectPieces(page, '');
    await expect(page.locator('.strip').first()).toContainText('Hard bot');
  });
});

test('moves that you took back are kept without a word, for the later Review Mode', async ({ page }) => {
  await openGame(page, 'e4 e5 Nf3 Nc6');
  await button(page, 'Undo move').click();
  await drag(page, 'f1', 'c4');
  await expect(thinking(page)).toBeVisible();
  await page.reload();
  await expectPieces(page, 'e4 e5 Bc4');
  const game = await storedGame(page);
  expect(game.moves.map(({ san }) => san)).toEqual(['e4', 'e5', 'Bc4']);
  expect(game.takenBack).toHaveLength(1);
  expect(game.takenBack[0]?.moves.map(({ san }) => san)).toEqual(['Nf3', 'Nc6']);
});

test.describe('when the app is open in two tabs, only one has the game', () => {
  async function expectNotice(page: Page): Promise<void> {
    await expect(heading(page, 'Your game is open in another tab')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Chessboard' })).toHaveCount(0);
  }

  async function openTab(context: BrowserContext): Promise<Page> {
    const tab = await context.newPage();
    await tab.goto('/');
    return tab;
  }

  /** Opera GX opens the tabs from last time like this when it starts, behind the new one. */
  const openUnseen = () => Object.defineProperty(document, 'visibilityState', { value: 'hidden' });

  test('the tab that you opened last, until you bring the game back', async ({ page, context }) => {
    await openGame(page, 'e4 e5');
    const second = await openTab(context);
    await expectPieces(second, 'e4 e5');
    await expectNotice(page);
    await drag(second, 'g1', 'f3');
    await expectPieces(second, 'e4 e5 Nf3');
    await button(page, 'Play here').click();
    await expectPieces(page, 'e4 e5 Nf3');
    await expectNotice(second);
  });

  test('a refresh keeps the game in the tab where you play', async ({ page, context }) => {
    await openGame(page, 'e4 e5');
    const second = await openTab(context);
    await expectPieces(second, 'e4 e5');
    await second.reload();
    await expectPieces(second, 'e4 e5');
    await expectNotice(page);
  });

  test('a tab that opens behind the one where you play leaves the game there', async ({ page, context }) => {
    await openGame(page, 'e4 e5');
    await context.addInitScript(openUnseen);
    await expectNotice(await openTab(context));
    await expectPieces(page, 'e4 e5');
  });

  test('a tab that opens where you cannot see it has the game when there is no other', async ({ page }) => {
    await page.addInitScript(openUnseen);
    await openGame(page, 'e4 e5');
  });

  test('in the other tab the bot stops thinking', async ({ page, context }) => {
    await openGame(page, 'e4');
    await expect.poll(() => page.workers().length).toBe(1);
    const second = await openTab(context);
    await expect(thinking(second)).toBeVisible();
    await expect.poll(() => page.workers().length).toBe(0);
  });

  for (const look of ['Light', 'Dark']) {
    test(`the notice fits and is easy to read in the ${look.toLowerCase()} look`, async ({ page, context }) => {
      await page.goto('/');
      await page.getByRole('radio', { name: look }).check();
      await openTab(context);
      await expectNotice(page);
      const { measured, unreadable } = await textContrast(page);
      expect(measured).toBeGreaterThan(4);
      expect(unreadable).toEqual([]);
      for (const [width, height] of [
        [1920, 960],
        [1024, 768],
        [768, 1024],
      ] as const) {
        await page.setViewportSize({ width, height });
        await expect(page.locator('.notice')).toBeInViewport({ ratio: 1 });
        expect(await overflow(page)).toEqual([0, 0]);
      }
    });
  }
});

test.describe('when something is wrong with the stored games', () => {
  const warning = (page: Page) =>
    page.getByText('This browser can’t save your game. Refreshing or closing the page ends it.');

  test('you can still play, and the app says that the game is not saved', async ({ page, quiet }) => {
    quiet.allow(/could not be (opened|saved)/);
    // This is what a browser does that is set to block the data of all websites.
    await page.addInitScript(() => {
      const refused = () => new DOMException('The request was denied.', 'SecurityError');
      IDBFactory.prototype.open = () => {
        throw refused();
      };
      LockManager.prototype.request = () => Promise.reject(refused());
    });
    await openGame(page, 'e4 e5', { next: 'Nf3 Nc6' });
    await expect(warning(page)).toBeVisible();
    await drag(page, 'g1', 'f3');
    await expectPieces(page, 'e4 e5 Nf3 Nc6');
  });

  test('there is no such warning while everything works', async ({ page }) => {
    await openGame(page, 'e4 e5');
    await expect(yourMove(page)).toBeVisible();
    await expect(warning(page)).toHaveCount(0);
  });

  test('a damaged game does not keep the app from opening', async ({ page, quiet }) => {
    quiet.allow(/could not be opened/);
    await openGame(page, 'e4 e5');
    await storedGame(page, (game) => Object.assign(game.moves[0] ?? {}, { to: 'e5' }));
    await page.reload();
    await expect(heading(page, 'New game')).toBeVisible();
    await startGame(page, { you: 'White', level: 'Easy' });
    await drag(page, 'e2', 'e4');
    await expectPieces(page, 'e4 e5');
  });
});
