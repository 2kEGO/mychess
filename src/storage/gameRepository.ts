import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { GameRecord } from '../core/types.ts';

interface Contents extends DBSchema {
  /** Only one: the game you are playing, or the last one you played. */
  current: {
    key: 'game';
    /** The version belongs to this format. When the format changes, the app can still read the old one. */
    value: GameRecord & { version: 1 };
  };
}

/** Keeps games in the database of the browser, on this PC. */
export class GameRepository {
  #database: Promise<IDBPDatabase<Contents>> | null = null;

  async loadCurrent(): Promise<GameRecord | undefined> {
    return (await this.#open()).get('current', 'game');
  }

  async saveCurrent(game: GameRecord): Promise<void> {
    await (await this.#open()).put('current', { ...game, version: 1 }, 'game');
  }

  /** The first time, this also creates the database. After a problem, the next call tries again. */
  #open(): Promise<IDBPDatabase<Contents>> {
    const forget = () => {
      this.#database = null;
    };
    if (!this.#database) {
      this.#database = openDB<Contents>('personal-chess-academy', 1, {
        upgrade: (database) => {
          database.createObjectStore('current');
        },
        terminated: forget,
      });
      this.#database.catch(forget);
    }
    return this.#database;
  }
}
