import type { GameState, Opponent } from '../../core/gameSession.ts';
import { materialAhead, pieceCount } from '../../core/material.ts';
import type { MoveChoice, Promotion, Square } from '../../core/types.ts';
import type { Question, StockfishClient } from '../stockfishClient.ts';
import { pickMove } from './movePicker.ts';
import { FINISHING, PROFILES, type Profile, THINKING_LIMIT } from './profiles.ts';

interface Situation {
  moves: readonly MoveChoice[];
  /** The position after these moves. */
  fen: string;
}

/** What a bot with this profile plays in this situation, written the way engines do. */
async function think(
  { depth, style }: Pick<Profile, 'depth' | 'style'>,
  fen: string,
  ask: (question: Omit<Question, 'moves' | 'signal'>) => ReturnType<StockfishClient['search']>,
): Promise<string> {
  const canFinish = pieceCount(fen) <= FINISHING.pieces && materialAhead(fen) >= FINISHING.ahead;
  const slips = 'slip' in style && Math.random() < style.slip;
  if (canFinish && !slips) return (await ask({ depth: FINISHING.depth, atMost: FINISHING.atMost })).best;

  const { best, lines } = await ask({ depth, atMost: THINKING_LIMIT, ...style });
  return 'elo' in style ? best : pickMove(lines, style);
}

/** The move of a bot with this profile. */
export async function botMove(
  engine: StockfishClient,
  profile: Pick<Profile, 'depth' | 'style'>,
  situation: Situation,
  signal?: AbortSignal,
): Promise<MoveChoice> {
  const moves = situation.moves.map(({ from, to, promotion = '' }) => from + to + promotion);
  const move = await think(profile, situation.fen, (question) =>
    engine.search({ moves, ...question, ...(signal && { signal }) }),
  );
  const promotion = move.slice(4);
  return {
    from: move.slice(0, 2) as Square,
    to: move.slice(2, 4) as Square,
    ...(promotion && { promotion: promotion as Promotion }),
  };
}

/** The bot: Stockfish, held back so that it plays like a person of the chosen level. */
export class StockfishOpponent implements Opponent {
  readonly #engine: StockfishClient;

  constructor(engine: StockfishClient) {
    this.#engine = engine;
  }

  async chooseMove(game: GameState, signal: AbortSignal): Promise<MoveChoice> {
    const profile = PROFILES[game.level];
    const shown = new Promise((resolve) => setTimeout(resolve, profile.replyAfter));
    const [move] = await Promise.all([botMove(this.#engine, profile, game, signal), shown]);
    return move;
  }
}
