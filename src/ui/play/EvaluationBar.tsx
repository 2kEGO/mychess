import type { Colour, Ending, Score } from '../../core/types.ts';
import { barReading } from './barReading.ts';

interface EvaluationBarProps {
  /** Seen from White. Null when there is none. */
  evaluation: Score | null;
  /** Once the game has ended, the bar shows the result. */
  ending: Ending | null;
  /** The side at the bottom of the board. */
  bottom: Colour;
}

/** The bar beside the board: the larger its white part, the better White stands. It turns together with the board. */
export function EvaluationBar({ evaluation, ending, bottom }: EvaluationBarProps) {
  const { white, end, label, spoken } = barReading(evaluation, ending);
  return (
    // biome-ignore lint/a11y/useSemanticElements: browsers draw a <meter> lying down, and without the number
    <div
      className={bottom === 'w' ? 'bar' : 'bar turned'}
      role="meter"
      aria-label="Evaluation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white)}
      aria-valuetext={spoken}
    >
      <div className="white" style={{ scale: `1 ${white / 100}` }} />
      <b className={`${end === 'w' ? 'on-white' : 'on-black'} ${end === bottom ? 'low' : 'high'}`}>{label}</b>
    </div>
  );
}
