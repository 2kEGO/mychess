import { ChessRules } from './chessRules.ts';
import { Listeners } from './listeners.ts';
import type { BotProfile, GameRecord, GameSetup, Level, Move, MoveChoice, Position, Score } from './types.ts';
import { canUndo, yourLastMove } from './undoPolicy.ts';

/** Who has to act now. "stuck" means that the bot could not answer and has to be asked again. */
export type Status = 'you' | 'bot' | 'stuck' | 'ended';

/** Everything the screens show about the current game. */
export interface GameState extends GameRecord, Position {
  status: Status;
}

/**
 * The part of a game that is stored. `Required` means that no field may be optional, because nobody would notice when
 * one is forgotten here. A field without a value is null.
 */
export function recordOf(game: GameRecord): Required<GameRecord> {
  const { id, you, level, profile, startedAt, endedAt, moves, takenBack, ending } = game;
  return { id, you, level, profile, startedAt, endedAt, moves, takenBack, ending };
}

/** Whoever plays the bot's side. */
export interface Opponent {
  /** How it plays at this level from now on. Every game keeps a copy. */
  profile(level: Level): BotProfile;
  /** Chooses a move for the side to move. The signal says when the answer is no longer needed. */
  chooseMove(game: GameState, signal: AbortSignal): Promise<MoveChoice>;
}

/** The game with one more move, which was played just now. */
function withMove(game: GameState, move: Move): GameState {
  return { ...game, moves: [...game.moves, { ...move, at: Date.now() }] };
}

/** The current game. This is the only place where a game can change. */
export class GameSession {
  readonly #opponent: Opponent;
  readonly #listeners = new Listeners();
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
  subscribe = this.#listeners.add;

  /** Starts a new game. A game that was still running is gone. */
  start = ({ you, level }: GameSetup): void => {
    this.#question.abort();
    this.#rules = new ChessRules();
    this.#continue({
      id: crypto.randomUUID(),
      you,
      level,
      profile: this.#opponent.profile(level),
      startedAt: Date.now(),
      endedAt: null,
      moves: [],
      takenBack: [],
      ending: null,
    });
  };

  /** Starts again from the first move, with the same colour and level. */
  restart = (): void => {
    if (this.#state) this.start(this.#state);
  };

  /** Goes on with a stored game. One that cannot be read is an error, and changes nothing. */
  resume = (record: GameRecord): void => {
    this.#rules = new ChessRules(record.moves);
    this.#question.abort();
    this.#continue(record);
  };

  /** Plays your move. Does nothing when it is not your turn, or when the move is not legal. */
  play = (choice: MoveChoice): void => {
    if (this.#state?.status !== 'you') return;
    const move = this.#rules.play(choice);
    if (move) this.#continue(withMove(this.#state, move));
  };

  /**
   * Takes back your last move and everything after it, so it is your turn again. That also opens a game again that had
   * ended with those moves.
   */
  undo = (): void => {
    const game = this.#state;
    if (!game || !canUndo(game)) return;
    this.#question.abort();
    const keep = yourLastMove(game);
    const moves = game.moves.slice(0, keep);
    this.#rules = new ChessRules(moves);
    const taken = { fen: this.#rules.position().fen, moves: game.moves.slice(keep), ending: game.ending };
    this.#continue({ ...game, moves, takenBack: [...game.takenBack, taken], ending: null });
  };

  /** Gives the game up. This is final. */
  resign = (): void => {
    const game = this.#state;
    if (!game || game.ending) return;
    this.#question.abort();
    this.#continue({ ...game, ending: { winner: game.you === 'w' ? 'b' : 'w', reason: 'resignation' } });
  };

  /** Asks the bot again after it could not answer. */
  retry = (): void => {
    if (this.#state?.status === 'stuck') this.#continue(this.#state);
  };

  /** Keeps what Stockfish thinks of the position on the board, together with the move that led to it. */
  keepEvaluation = (evaluation: Score): void => {
    const game = this.#state;
    const last = game?.moves.at(-1);
    if (!game || !last) return;
    this.#show({ ...game, moves: [...game.moves.slice(0, -1), { ...last, evaluation }] });
  };

  /** Stops the bot for good, because the game goes on somewhere else. */
  stop = (): void => this.#question.abort();

  /** Shows the game as it stands now. When it is the bot's turn, the bot starts thinking. */
  #continue(record: GameRecord): void {
    const position = this.#rules.position();
    // The rules know every ending except a resignation.
    const ending = position.ending ?? record.ending;
    const endedAt = ending && (record.endedAt ?? Date.now());
    const status = ending ? 'ended' : position.turn === record.you ? 'you' : 'bot';
    const legalMoves = ending ? [] : position.legalMoves;
    const game: GameState = { ...recordOf(record), ...position, legalMoves, ending, endedAt, status };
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
    // The position may have got its evaluation in the meantime.
    const now = this.#state ?? game;
    if (move) this.#continue(withMove(now, move));
    else this.#show({ ...now, status: 'stuck' });
  }

  #show(state: GameState): void {
    this.#state = state;
    this.#listeners.tell();
  }
}
