import type { BrowserContext, Page } from '@playwright/test';
import type { FinishedGame, GameRecord } from '../../../src/core/types.ts';

/**
 * Reads the game that the browser has stored. With `change`, stores it again after that change. The change runs in the
 * page and cannot see anything of the test except `data`.
 */
export function storedGame<Data>(
  page: Page,
  change?: (game: GameRecord, data: Data) => void,
  data?: Data,
): Promise<GameRecord> {
  return page.evaluate(
    ({ code, data }) =>
      new Promise<GameRecord>((resolve, reject) => {
        const opening = indexedDB.open('personal-chess-academy');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const work = opening.result.transaction('current', 'readwrite');
          const reading = work.objectStore('current').get('game');
          reading.onsuccess = () => {
            if (!code) return;
            new Function('game', 'data', `(${code})(game, data)`)(reading.result, data);
            work.objectStore('current').put(reading.result, 'game');
          };
          work.oncomplete = () => {
            opening.result.close();
            resolve(reading.result);
          };
        };
      }),
    { code: change?.toString(), data },
  );
}

/** All games in the history, after adding these. The app must have been open before, because it makes the database. */
export function storedHistory(page: Page, add: FinishedGame[] = []): Promise<FinishedGame[]> {
  return page.evaluate(
    (add) =>
      new Promise<FinishedGame[]>((resolve, reject) => {
        const opening = indexedDB.open('personal-chess-academy');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const work = opening.result.transaction('finished', 'readwrite');
          const store = work.objectStore('finished');
          for (const game of add) store.put({ ...game, version: 2 });
          const reading = store.getAll();
          work.onerror = () => reject(work.error);
          work.oncomplete = () => {
            opening.result.close();
            resolve(reading.result);
          };
        };
      }),
    add,
  );
}

/**
 * A tab with the app from before there was a history: it stores only the current game. The app of today must not have
 * been open yet.
 */
export async function openOldVersion(context: BrowserContext, game: object): Promise<Page> {
  const tab = await context.newPage();
  const body = '<link rel="icon" href="data:,">The old version';
  await tab.route('**/old', (route) => route.fulfill({ contentType: 'text/html', body }));
  await tab.goto('/old');
  await tab.evaluate(
    (game) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('personal-chess-academy', 1);
        opening.onerror = () => reject(opening.error);
        opening.onupgradeneeded = () => opening.result.createObjectStore('current').put(game, 'game');
        opening.onsuccess = () => {
          // Not closed, just as the old version never did that.
          Object.assign(window, { database: opening.result });
          resolve();
        };
      }),
    game,
  );
  return tab;
}
