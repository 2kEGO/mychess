import type { GameRecord, Level } from './types.ts';

/** How many times you may take back a move in one game. */
export const UNDO_LIMIT: Record<Level, number> = {
  easy: Number.POSITIVE_INFINITY,
  medium: Number.POSITIVE_INFINITY,
  hard: Number.POSITIVE_INFINITY,
};

/** Where your last move stands in the list of moves. Below zero when you have not made one yet. */
export function yourLastMove({ you, moves }: Pick<GameRecord, 'you' | 'moves'>): number {
  // White made the moves 0, 2, 4 and so on.
  const lastIsYours = (moves.length % 2 === 1) === (you === 'w');
  return moves.length - (lastIsYours ? 1 : 2);
}

/** You can take back a move whenever you have made one, also after the game has ended. Only resigning is final. */
export function canUndo(game: GameRecord, limits = UNDO_LIMIT): boolean {
  const resigned = game.ending?.reason === 'resignation';
  return yourLastMove(game) >= 0 && !resigned && game.takenBack.length < limits[game.level];
}
