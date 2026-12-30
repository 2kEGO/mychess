import { ChessRules } from './chessRules.ts';
import type { FinishedGame, Position } from './types.ts';

/** The position after the first moves of a finished game. It is only there to look at, so nothing can move. */
export function positionAfter({ moves, ending }: FinishedGame, count: number): Position {
  const position = new ChessRules(moves.slice(0, count)).position();
  return { ...position, legalMoves: [], ending: count === moves.length ? ending : null };
}
