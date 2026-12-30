import { Chess } from 'chess.js';
import type { Colour, Ending, FinishedGame, Level, Promotion } from '../../src/core/types.ts';

interface Facts {
  id?: string;
  you?: Colour;
  level?: Level;
  startedAt?: number;
}

function endingOf(chess: Chess, you: Colour): Ending {
  if (chess.isCheckmate()) return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient' };
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'threefold' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty' };
  return { winner: you === 'w' ? 'b' : 'w', reason: 'resignation' };
}

/** A written game as the app stores it, worked out without the app. When it did not end by itself, you resigned. */
export function finishedGame(
  game: string,
  { id = crypto.randomUUID(), you = 'w', level = 'easy', startedAt = Date.UTC(2026, 11, 27, 12) }: Facts = {},
): FinishedGame {
  const chess = new Chess();
  const moves = game
    .split(' ')
    .filter(Boolean)
    .map((san, i) => {
      const { from, to, promotion, after } = chess.move(san);
      const move = { from, to, ...(promotion && { promotion: promotion as Promotion }), san, fen: after };
      return { ...move, at: startedAt + (i + 1) * 4000, evaluation: { cp: 10 * i } };
    });
  return {
    id,
    you,
    level,
    profile: { depth: 3, candidates: 14, spread: 5, slip: 0.03, openings: false, replyAfter: 500 },
    startedAt,
    endedAt: startedAt + (moves.length + 1) * 4000,
    moves,
    takenBack: [],
    ending: endingOf(chess, you),
  };
}
