import { START_EVALUATION } from '../../core/evaluation.ts';
import type { GameSession, GameState } from '../../core/gameSession.ts';
import { Listeners } from '../../core/listeners.ts';
import type { Colour, Score } from '../../core/types.ts';
import type { StockfishClient } from '../stockfishClient.ts';
import { toUci } from '../uciMoves.ts';

/**
 * How long Stockfish thinks about a position, in milliseconds. It looks twice: after the first look the bar moves, after
 * the second one the evaluation is final. Then the engine rests until the next move.
 */
export const LOOKS = {
  /** On your turn there is time. */
  you: [100, 900],
  /** The bot answers after half a second, and this has to be done by then. */
  bot: [100, 300],
};

/** How many half-moves to look ahead at most. Only forced lines and simple endings get there before the time is up. */
const DEPTH = 30;

function seenFromWhite(score: Score, turn: Colour): Score {
  if (turn === 'w') return score;
  // Written this way around, an equal position gives 0 and not -0.
  return 'cp' in score ? { cp: 0 - score.cp } : { mate: 0 - score.mate };
}

/** Follows a game, and knows who is better in the position on the board. It has an engine of its own, at full strength. */
export class EvaluationService {
  readonly #session: GameSession;
  readonly #engine: StockfishClient;
  readonly #listeners = new Listeners();
  #latest: Score | null = START_EVALUATION;
  /** The position that was looked at last, in FEN. */
  #position = '';
  #search = new AbortController();

  constructor(session: GameSession, engine: StockfishClient) {
    this.#session = session;
    this.#engine = engine;
    session.subscribe(this.#follow);
    this.#follow();
  }

  /** The latest evaluation, seen from White. Null when the engine could not give one. */
  getState = (): Score | null => this.#latest;

  /** Calls the listener after every change, until the returned function is called. */
  subscribe = this.#listeners.add;

  /** Stops for good, because the game goes on somewhere else. */
  stop = (): void => this.#search.abort();

  #follow = (): void => {
    const game = this.#session.getState();
    if (!game) return;
    if (game.ending) this.#search.abort();
    if (game.fen === this.#position) return;
    this.#search.abort();
    this.#position = game.fen;
    const last = game.moves.at(-1);
    const known = last ? last.evaluation : START_EVALUATION;
    if (known) this.#show(known);
    else if (!game.ending) void this.#evaluate(game);
  };

  async #evaluate({ moves, turn, you }: GameState): Promise<void> {
    this.#search = new AbortController();
    const { signal } = this.#search;
    const question = { moves: moves.map(toUci), depth: DEPTH, signal };
    try {
      for (const atMost of LOOKS[turn === you ? 'you' : 'bot']) {
        const [line] = (await this.#engine.search({ ...question, atMost })).lines;
        if (signal.aborted) return;
        if (!line) throw new Error('the engine gave no score');
        this.#show(seenFromWhite(line.score, turn));
      }
      if (this.#latest) this.#session.keepEvaluation(this.#latest);
    } catch (problem) {
      if (signal.aborted) return;
      console.error('The position could not be evaluated:', problem);
      // An old evaluation would be wrong here. The next change of the game tries again.
      this.#position = '';
      this.#show(null);
    }
  }

  #show(evaluation: Score | null): void {
    this.#latest = evaluation;
    this.#listeners.tell();
  }
}
