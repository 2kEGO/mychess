// A simulated person, to try the levels out on. It plays about as well as the user, who is rated 1000 to 1200 in rapid
// games on Chess.com. It is no more than a stand-in: how a level feels in the user's own games counts for more.
import type { MoveChoice } from '../../src/core/types.ts';
import type { StockfishClient } from '../../src/engine/stockfishClient.ts';
import { fromUci, toUci } from '../../src/engine/uciMoves.ts';
import { winChance } from '../../src/engine/winChance.ts';

/**
 * How much of its chance to win the person gives away with its next move, in points of 100.
 *
 * The shares are those of people rated 1400 to 1599 on Lichess, which is 1000 to 1200 on Chess.com (chessgoals.com):
 * 28% of their moves cost at least 5 points, 15.7% at least 10, and so on. They come from 2,360 slow games with engine
 * scores (database.lichess.org, June 2025), counting positions in which both sides could still win.
 */
export function nextLoss(random: () => number = Math.random): number {
  const between = (low: number, high: number) => low + (high - low) * random();
  /** Mostly small numbers, sometimes a big one. */
  const around = (mean: number) => -mean * Math.log(1 - random());

  const roll = random();
  if (roll < 0.045) return 25 + around(12);
  if (roll < 0.097) return between(15, 25);
  if (roll < 0.157) return between(10, 15);
  if (roll < 0.28) return between(5, 10);
  return Math.min(4.9, around(1.1));
}

export interface PersonMove {
  choice: MoveChoice;
  /** The person's chance to win before and after this move. */
  before: number;
  after: number;
}

/** Plays the move that gives away about as much as the person's next move should. */
export async function personMove(engine: StockfishClient, moves: readonly MoveChoice[]): Promise<PersonMove> {
  const { lines } = await engine.search({ moves: moves.map(toUci), depth: 8, candidates: 24, atMost: 80 });
  const options = lines.map(({ move, score }) => ({ choice: fromUci(move), after: winChance(score) }));
  const before = Math.max(...options.map(({ after }) => after));
  const loss = nextLoss();
  // Many moves cost the same. The bit of chance makes sure that it is not always the first of them.
  const distance = new Map(
    options.map((option) => [option, Math.abs(before - option.after - loss) + 0.2 * Math.random()]),
  );
  const [closest] = options.sort((a, b) => (distance.get(a) ?? 0) - (distance.get(b) ?? 0));
  if (!closest) throw new Error('there is no move to choose from');
  return { ...closest, before };
}
