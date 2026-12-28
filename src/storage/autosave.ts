import { type GameSession, recordOf } from '../core/gameSession.ts';
import { Listeners } from '../core/listeners.ts';
import type { GameRecord } from '../core/types.ts';

/** Saves the game after every change, so it goes on where it was after the app was closed. */
export class Autosave {
  readonly #listeners = new Listeners();
  #works = true;

  constructor(session: GameSession, save: (game: GameRecord) => Promise<void>) {
    session.subscribe(() => {
      const game = session.getState();
      if (!game) return;
      save(recordOf(game)).then(
        () => this.#report(true),
        (problem) => {
          console.error('The game could not be saved:', problem);
          this.#report(false);
        },
      );
    });
  }

  /** False when the last change could not be saved. */
  works = (): boolean => this.#works;

  /** Calls the listener when saving stops working or works again. */
  subscribe = this.#listeners.add;

  #report(works: boolean): void {
    if (works === this.#works) return;
    this.#works = works;
    this.#listeners.tell();
  }
}
