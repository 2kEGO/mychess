import { ChessRules } from './chessRules.ts';
import type { Move, MoveChoice, Position } from './types.ts';

/** Everything the screens show about the current game. */
export interface GameState extends Position {
  moves: readonly Move[];
}

/** The current game. This is the only place where a game can change. */
export class GameSession {
  readonly #rules = new ChessRules();
  readonly #listeners = new Set<() => void>();
  #state: GameState = { ...this.#rules.position(), moves: [] };

  getState = (): GameState => this.#state;

  /** Calls the listener after every change, until the returned function is called. */
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  play = (choice: MoveChoice): void => {
    const move = this.#rules.play(choice);
    if (move) this.#change({ ...this.#rules.position(), moves: [...this.#state.moves, move] });
  };

  #change(state: GameState): void {
    this.#state = state;
    for (const listener of this.#listeners) listener();
  }
}
