import type { Page } from '@playwright/test';
import type { GameRecord } from '../../../src/core/types.ts';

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
