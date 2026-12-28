import type { Page } from '@playwright/test';
import type { GameRecord } from '../../../src/core/types.ts';

/** Reads the game that the browser has stored. With `change`, stores it again after that change. */
export function storedGame(page: Page, change?: (game: GameRecord) => void): Promise<GameRecord> {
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
