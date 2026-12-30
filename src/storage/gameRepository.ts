import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { Listeners } from '../core/listeners.ts';
import type { FinishedGame, GameRecord } from '../core/types.ts';
import { fromVersion1, isFinished, type Stored, type StoredVersion1 } from './storedGame.ts';

interface Contents extends DBSchema {
  /** Only one: the game you are playing, or the last one you played. */
  current: { key: 'game'; value: Stored };
  /** The history: every game that has ended. */
  finished: { key: string; value: Stored<FinishedGame>; indexes: { startedAt: number } };
}

/** Keeps games in the database of the browser, on this PC. */
export class GameRepository {
  readonly #onBlocked: () => void;
  readonly #listeners = new Listeners();
  #database: Promise<IDBPDatabase<Contents>> | null = null;

  /** `onBlocked` hears that the database has to wait until another tab with an old version of the app is closed. */
  constructor(onBlocked: () => void) {
    this.#onBlocked = onBlocked;
  }

  /** Calls the listener after every change in the history. */
  subscribe = this.#listeners.add;

  async loadCurrent(): Promise<GameRecord | undefined> {
    const game = await (await this.#open()).get('current', 'game');
    // One from an old version that could not be read is still there as it was.
    return game?.version === 2 ? game : undefined;
  }

  /**
   * Stores the current game, and also puts it in the history once it has ended. One that you open again stays in the
   * history as it was, until it ends again.
   */
  save = async (game: GameRecord): Promise<void> => {
    const stored: Stored = { ...game, version: 2 };
    const work = (await this.#open()).transaction(['current', 'finished'], 'readwrite');
    await Promise.all([
      work.objectStore('current').put(stored, 'game'),
      isFinished(stored) && work.objectStore('finished').put(stored),
      work.done,
    ]);
    if (isFinished(stored)) this.#changed();
  };

  /** The newest games of the history, and how many there are in total. */
  async newest(count: number): Promise<{ games: FinishedGame[]; total: number }> {
    const finished = (await this.#open()).transaction('finished').store;
    const total = finished.count();
    const games: FinishedGame[] = [];
    let place = await finished.index('startedAt').openCursor(null, 'prev');
    while (place && games.length < count) {
      games.push(place.value);
      place = await place.continue();
    }
    return { games, total: await total };
  }

  /** A game of the history. */
  async find(id: string): Promise<FinishedGame | undefined> {
    return (await this.#open()).get('finished', id);
  }

  /** The whole history. */
  async all(): Promise<Stored<FinishedGame>[]> {
    return (await this.#open()).getAll('finished');
  }

  /** Adds games to the history, all of them or none. One with the same id is replaced. */
  async add(games: readonly Stored<FinishedGame>[]): Promise<void> {
    const work = (await this.#open()).transaction('finished', 'readwrite');
    await Promise.all([...games.map((game) => work.store.put(game)), work.done]);
    this.#changed();
  }

  #changed(): void {
    this.#listeners.tell();
    // From now on there is something to lose. Browsers clear protected data only when you ask them to.
    void navigator.storage?.persist();
  }

  /** The first time, this also creates the database. After a problem, the next call tries again. */
  #open(): Promise<IDBPDatabase<Contents>> {
    const forget = () => {
      this.#database = null;
    };
    if (!this.#database) {
      const opening = openDB<Contents>('personal-chess-academy', 2, {
        async upgrade(database, before, _, work) {
          if (before < 1) database.createObjectStore('current');
          const finished = database.createObjectStore('finished', { keyPath: 'id' });
          finished.createIndex('startedAt', 'startedAt');
          try {
            const current = work.objectStore('current');
            const old = (await current.get('game')) as StoredVersion1 | undefined;
            if (!old) return;
            const game = fromVersion1(old);
            await current.put(game, 'game');
            if (isFinished(game)) await finished.put(game);
          } catch (problem) {
            // Without this game, the app still works.
            console.error('The game from the old version could not be opened:', problem);
          }
        },
        blocked: this.#onBlocked,
        // Another tab has a newer version of the app, and waits for this one.
        blocking: () => {
          forget();
          void opening.then((database) => database.close());
        },
        terminated: forget,
      });
      this.#database = opening;
      opening.catch(forget);
    }
    return this.#database;
  }
}
