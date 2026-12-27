import type { GameState } from '../../core/gameSession.ts';
import { Icon } from '../shared/Icon.tsx';
import { endingText } from '../shared/words.ts';

/** What the app cannot do yet, and the milestone that brings it. A line goes away when its milestone is done. */
const STILL_TO_COME = [
  ['Undo, resign, restart', 6],
  ['Evaluation bar', 7],
  ['Move list', 8],
  ['Saved games', 10],
] as const;

interface GamePanelProps {
  game: GameState;
  onNewGame: () => void;
  /** Asks the bot again after it could not move. */
  onRetry: () => void;
}

/** The paper beside the board during a game, with the buttons under it. */
export function GamePanel({ game, onNewGame, onRetry }: GamePanelProps) {
  const stuck = game.status === 'stuck';
  return (
    <div className="side">
      <section className="notice sheet" aria-live="polite">
        <Notice {...game} />
      </section>
      <div className="controls">
        {stuck && (
          <button type="button" className="btn main" onClick={onRetry}>
            Try again
          </button>
        )}
        <button type="button" className={game.ending ? 'btn main' : 'btn'} onClick={onNewGame}>
          <Icon name="plus" />
          New game
        </button>
      </div>
    </div>
  );
}

function Notice({ status, ending, you, moves }: GameState) {
  if (ending) {
    const { head, why } = endingText(ending, you, moves.length);
    return (
      <>
        <h1>{head}</h1>
        <p>{why}</p>
      </>
    );
  }
  if (status === 'stuck') {
    return (
      <>
        <h1>The bot can’t move</h1>
        <p>Check that the Start Chess Academy window is still open, then try again.</p>
      </>
    );
  }
  return (
    <>
      <h1>Still to come</h1>
      <dl>
        {STILL_TO_COME.map(([what, milestone]) => (
          <div key={what}>
            <dt>{what}</dt>
            <dd>Milestone {milestone}</dd>
          </div>
        ))}
      </dl>
      <p>Until milestone 6, refreshing or closing the page ends your game.</p>
    </>
  );
}
