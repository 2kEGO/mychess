import type { ReactNode } from 'react';
import type { GameState } from '../../core/gameSession.ts';
import { endingText } from '../shared/words.ts';
import { MoveList } from './MoveList.tsx';

interface GamePanelProps {
  game: GameState;
  /** False when the browser could not store the game. */
  isSaved: boolean;
  /** The buttons under the paper. */
  children: ReactNode;
}

/** The paper beside the board during a game: the moves, and above them what you have to know. The buttons are under it. */
export function GamePanel({ game, isSaved, children }: GamePanelProps) {
  const message = messageAbout(game, isSaved);
  return (
    <div className="side">
      <section className="sheet">
        {/* Always there, because screen readers only notice a change inside something they know already. */}
        <div aria-live="polite">{message && <div className="notice">{message}</div>}</div>
        <MoveList {...game} />
      </section>
      {children}
    </div>
  );
}

function messageAbout({ status, ending, you, moves }: GameState, isSaved: boolean): ReactNode {
  if (ending) {
    const { head, why } = endingText(ending, you, moves.length);
    return (
      <>
        <h1>{head}</h1>
        <p>{why}</p>
      </>
    );
  }
  const unsaved = !isSaved && <p>This browser can’t save your game. Refreshing or closing the page ends it.</p>;
  if (status !== 'stuck') return unsaved;
  return (
    <>
      <h1>The bot can’t move</h1>
      <p>Check that the Start Chess Academy window is still open, then try again.</p>
      {unsaved}
    </>
  );
}
