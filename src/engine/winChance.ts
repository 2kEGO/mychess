import type { Score } from './stockfishClient.ts';

/**
 * How likely the side to move is to win, from 0 to 100.
 *
 * Losing a pawn matters much in an equal game and little when you are already a queen ahead. This curve shows that,
 * a count of pawns does not. It is the curve that Lichess found in millions of games between people.
 */
export function winChance(score: Score): number {
  if ('mate' in score) return score.mate > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * score.cp));
}
