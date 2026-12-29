import { winChance } from '../../core/evaluation.ts';
import type { Colour, Ending, Score } from '../../core/types.ts';
import { COLOUR, resultScore } from '../shared/words.ts';

export interface BarReading {
  /** White's part of the bar, in percent. */
  white: number;
  /** The side at whose end the number stands: the one that is better. */
  end: Colour;
  label: string;
  /** The same in words, for people who cannot see the bar. */
  spoken: string;
}

/** What each side keeps of the bar at least, in percent. Only a forced checkmate fills it completely. */
const LEAST = 5;

const RESULT = {
  w: { white: 100, end: 'w', spoken: 'White won' },
  b: { white: 0, end: 'b', spoken: 'Black won' },
  draw: { white: 50, end: 'w', spoken: 'Draw' },
} as const;

/** What the evaluation bar shows. The evaluation is seen from White, and so is the number: minus means Black is better. */
export function barReading(evaluation: Score | null, ending: Ending | null): BarReading {
  if (ending) return { ...RESULT[ending.winner ?? 'draw'], label: resultScore(ending.winner).text };
  if (!evaluation) return { white: 50, end: 'w', label: '–', spoken: 'No evaluation' };

  const isMate = 'mate' in evaluation;
  const value = isMate ? evaluation.mate : evaluation.cp / 100;
  const end = value < 0 ? 'b' : 'w';
  const size = Math.abs(value);
  if (isMate) {
    const moves = size === 1 ? '1 move' : `${size} moves`;
    const label = `${end === 'b' ? '−' : ''}M${size}`;
    return { white: winChance(evaluation), end, label, spoken: `${COLOUR[end]} can force checkmate in ${moves}` };
  }
  const white = Math.min(100 - LEAST, Math.max(LEAST, winChance(evaluation)));
  // Large numbers go without the tenths, which nobody needs then and which would not fit.
  const pawns = size.toFixed(size < 9.95 ? 1 : 0);
  if (pawns === '0.0') return { white, end: 'w', label: pawns, spoken: 'Equal' };
  const label = `${end === 'b' ? '−' : '+'}${pawns}`;
  return { white, end, label, spoken: `${COLOUR[end]} is better by ${pawns}` };
}
