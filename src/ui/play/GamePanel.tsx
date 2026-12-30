import type { ReactNode } from 'react';
import type { GameState, Status } from '../../core/gameSession.ts';
import { GameResult } from '../game/GameResult.tsx';
import { MoveList } from '../game/MoveList.tsx';

interface GamePanelProps {
  game: GameState;
  /** False when the browser could not store the game. */
  isSaved: boolean;
  /** The buttons under the paper. */
  children: ReactNode;
}

/** The paper beside the board during a game: the moves, and above them what you have to know. The buttons are under it. */
export function GamePanel({ game, isSaved, children }: GamePanelProps) {
  const { ending, you, level, startedAt, moves } = game;
  const message = messageAbout(game.status, isSaved);
  return (
    <div className="side">
      <section className="sheet">
        {/* Always there, because screen readers only notice a change inside something they know already. */}
        <div aria-live="polite">
          {ending ? (
            <GameResult ending={ending} you={you} level={level} startedAt={startedAt} halfMoves={moves.length}>
              {!isSaved && <p>This browser can’t save your game, so it isn’t in the history.</p>}
            </GameResult>
          ) : (
            message && <div className="notice">{message}</div>
          )}
        </div>
        <MoveList moves={moves} you={you} level={level} shown={moves.length} goesOn={!ending} />
      </section>
      {children}
    </div>
  );
}

/** What you have to know during a game, if anything. */
function messageAbout(status: Status, isSaved: boolean): ReactNode {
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
