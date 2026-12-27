import { ChessRules } from './chessRules.ts';
import type { GameSetup, Move, MoveChoice, Position } from './types.ts';

/** Who has to act now. "stuck" means that the bot could not answer and has to be asked again. */
export type Status = 'you' | 'bot' | 'stuck' | 'ended';

/** Everything the screens show about the current game. */
export interface GameState extends GameSetup, Position {
  /** Different for every game, so a saved game can be found again. */
  id: string;
  status: Status;
  moves: readonly Move[];
}

/** Whoever plays the bot's side. */
export interface Opponent {
  /** Chooses a move for the side to move. The signal says when the answer is no longer needed. */
  chooseMove(game: GameState, signal: AbortSignal): Promise<MoveChoice>;
}

/** The current game. This is the only place where a game can change. */
export class GameSession {
  readonly #opponent: Opponent;
  readonly #listeners = new Set<() => void>();
  #rules = new ChessRules();
  #state: GameState | null = null;
  /** The question the bot is thinking about. */
  #question = new AbortController();

  constructor(opponent: Opponent) {
    this.#opponent = opponent;
  }

  /** The current game, or null before the first one starts. */
  getState = (): GameState | null => this.#state;

  /** Calls the listener after every change, until the returned function is called. */
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Starts a new game. A game that was still running is gone. */
  start = ({ you, level }: GameSetup): void => {
    this.#question.abort();
    this.#rules = new ChessRules();
    this.#continue({ id: crypto.randomUUID(), you, level, moves: [] });
  };

  /** Plays your move. Does nothing when it is not your turn, or when the move is not legal. */
  play = (choice: MoveChoice): void => {
    if (this.#state?.status !== 'you') return;
    const move = this.#rules.play(choice);
    if (move) this.#continue({ ...this.#state, moves: [...this.#state.moves, move] });
  };

  /** Asks the bot again after it could not answer. */
  retry = (): void => {
    if (this.#state?.status === 'stuck') this.#continue(this.#state);
  };

  /** Shows the game as it stands now. When it is the bot's turn, the bot starts thinking. */
  #continue({ id, you, level, moves }: Pick<GameState, 'id' | 'you' | 'level' | 'moves'>): void {
    const position = this.#rules.position();
    const status = position.ending ? 'ended' : position.turn === you ? 'you' : 'bot';
    const game: GameState = { ...position, id, you, level, status, moves };
    this.#show(game);
    if (status === 'bot') void this.#askBot(game);
  }

  async #askBot(game: GameState): Promise<void> {
    this.#question = new AbortController();
    const { signal } = this.#question;
    let move: Move | null = null;
    try {
      const choice = await this.#opponent.chooseMove(game, signal);
      if (signal.aborted) return;
      move = this.#rules.play(choice);
      if (!move) throw new Error(`the bot chose ${choice.from}-${choice.to}, which is not legal in ${game.fen}`);
    } catch (problem) {
      if (signal.aborted) return;
      console.error('The bot could not move:', problem);
    }
    if (move) this.#continue({ ...game, moves: [...game.moves, move] });
    else this.#show({ ...game, status: 'stuck' });
  }

  #show(state: GameState): void {
    this.#state = state;
    for (const listener of this.#listeners) listener();
  }
}
