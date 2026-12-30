import { readMove } from '../../core/chessRules.ts';
import type { GameState, Opponent } from '../../core/gameSession.ts';
import { materialAhead, pieceCount } from '../../core/material.ts';
import type { BotProfile, Level, Move, MoveChoice } from '../../core/types.ts';
import type { StockfishClient } from '../stockfishClient.ts';
import { fromUci, toUci } from '../uciMoves.ts';
import { pickMove } from './movePicker.ts';
import { openingMove } from './openings.ts';
import { FINISHING, FIRST_MOVES, PROFILES, THINKING_LIMIT } from './profiles.ts';

interface Situation {
  moves: readonly Move[];
  /** The position after these moves. */
  fen: string;
}

/** The move of a bot with this profile. */
export async function botMove(
  engine: StockfishClient,
  profile: Omit<BotProfile, 'replyAfter'>,
  { moves, fen }: Situation,
  signal?: AbortSignal,
): Promise<MoveChoice> {
  const known = profile.openings && openingMove(moves.map(({ san }) => san));
  if (known) return readMove(fen, known);

  const question = { moves: moves.map(toUci), ...(signal && { signal }) };
  const canFinish = pieceCount(fen) <= FINISHING.pieces && materialAhead(fen) >= FINISHING.ahead;
  if (canFinish && Math.random() >= profile.slip) {
    const { depth, atMost } = FINISHING;
    return fromUci((await engine.search({ ...question, depth, atMost })).best);
  }

  const { depth, candidates, slip } = profile;
  const { lines } = await engine.search({ ...question, depth, candidates, atMost: THINKING_LIMIT });
  const strict = profile.openings && moves.length < 2 * FIRST_MOVES.moves;
  const spread = strict ? profile.spread / FIRST_MOVES.stricter : profile.spread;
  return fromUci(pickMove(lines, { spread, slip }));
}

/** The bot: Stockfish, held back so that it plays like a person of the chosen level. */
export class StockfishOpponent implements Opponent {
  readonly #engine: StockfishClient;

  constructor(engine: StockfishClient) {
    this.#engine = engine;
  }

  profile(level: Level): BotProfile {
    return PROFILES[level];
  }

  async chooseMove(game: GameState, signal: AbortSignal): Promise<MoveChoice> {
    const { profile } = game;
    const shown = new Promise((resolve) => setTimeout(resolve, profile.replyAfter));
    const [move] = await Promise.all([botMove(this.#engine, profile, game, signal), shown]);
    return move;
  }
}
