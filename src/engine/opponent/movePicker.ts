import { winChance } from '../../core/evaluation.ts';
import type { Score } from '../../core/types.ts';
import type { ScoredMove } from '../stockfishClient.ts';
import type { Profile } from './profiles.ts';

/** What a move is worth to the bot: its chance to win. Checkmate counts extra, and the sooner it comes the more. */
function worth(score: Score): number {
  return winChance(score) + ('mate' in score ? 40 / score.mate : 0);
}

/** Leaves out promotions to a rook, bishop or knight. Nobody plays them, unless a queen would spoil the game. */
function sensible(lines: readonly ScoredMove[]): ScoredMove[] {
  return lines.filter(({ move, score }) => {
    const queen = lines.find((line) => line.move === `${move.slice(0, 4)}q`);
    return !queen || queen.move === move || winChance(score) > winChance(queen.score) + 20;
  });
}

/**
 * Chooses one of the scored moves, the way a player of this level might.
 *
 * Usually any reasonable move will do, and better ones are more likely. Now and then the bot slips: it plays a move
 * that costs something, but not one that throws the whole game away.
 */
export function pickMove(
  scored: readonly ScoredMove[],
  { spread, slip }: Pick<Profile, 'spread' | 'slip'>,
  random: () => number = Math.random,
): string {
  const lines = sensible(scored);
  const values = lines.map(({ score }) => worth(score));
  const best = Math.max(...values);
  const slips = random() < slip;
  const weights = values.map((value) => {
    const loss = best - value;
    if (slips) return loss > 8 && loss < 45 ? 1 : 0.02;
    return Math.exp(-loss / spread) * (loss > 30 ? 0.05 : 1);
  });

  let left = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const chosen = lines.find((_, index) => {
    left -= weights[index] ?? 0;
    return left <= 0;
  });
  const move = (chosen ?? lines[0])?.move;
  if (!move) throw new Error('there is no move to choose from');
  return move;
}
