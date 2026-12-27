import { ChessRules } from './chessRules.ts';
import type { GameSetup, Move, MoveChoice, Position } from './types.ts';

/** Everything the screens show about the current game. */
export interface GameState extends GameSetup, Position {
  /** Different for every game, so a saved game can be found again. */
  id: string;
  moves: readonly Move[];
}

/** The current game. This is the only place where a game can change. */
export class GameSession {
  readonly #listeners = new Set<() => void>();
  #rules = new ChessRules();
  #state: GameState | null = null;

  /** The current game, or null before the first one starts. */
  getState = (): GameState | null => this.#state;

  /** Calls the listener after every change, until the returned function is called. */
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Starts a new game. A game that was still running is gone. */
  start = ({ you, level }: GameSetup): void => {
    this.#rules = new ChessRules();
    this.#change({ ...this.#rules.position(), id: crypto.randomUUID(), you, level, moves: [] });
  };

  play = (choice: MoveChoice): void => {
    if (!this.#state) return;
    const move = this.#rules.play(choice);
    if (move) this.#change({ ...this.#state, ...this.#rules.position(), moves: [...this.#state.moves, move] });
  };

  #change(state: GameState): void {
    this.#state = state;
    for (const listener of this.#listeners) listener();
  }
}
