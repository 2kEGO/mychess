import type { ReactNode } from 'react';
import type { GameState } from '../../core/gameSession.ts';
import { endingText } from '../shared/words.ts';

/** What the app cannot do yet, and the milestone that brings it. A line goes away when its milestone is done. */
const STILL_TO_COME = [
  ['Evaluation bar', 7],
  ['Move list', 8],
  ['Saved games', 10],
] as const;

interface GamePanelProps {
  game: GameState;
  /** False when the browser could not store the game. */
  isSaved: boolean;
  /** The buttons under the paper. */
  children: ReactNode;
}

/** The paper beside the board during a game, with the buttons under it. */
export function GamePanel({ game, isSaved, children }: GamePanelProps) {
  return (
    <div className="side">
      <section className="notice sheet" aria-live="polite">
        <Notice {...game} />
        {!isSaved && !game.ending && <p>This browser can’t save your game. Refreshing or closing the page ends it.</p>}
      </section>
      {children}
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
    </>
  );
}
