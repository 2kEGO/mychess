import type { ComponentProps } from 'react';
import type { GameState } from '../../core/gameSession.ts';
import { canUndo, yourLastMove } from '../../core/undoPolicy.ts';
import { replayAddress } from '../address.ts';
import { Icon } from '../shared/Icon.tsx';

interface ControlProps extends ComponentProps<'button'> {
  icon: ComponentProps<typeof Icon>['name'];
  children: string;
}

function Control({ icon, className = '', children, ...button }: ControlProps) {
  return (
    <button type="button" className={`btn ${className}`} {...button}>
      <Icon name={icon} />
      {children}
    </button>
  );
}

interface GameControlsProps {
  game: GameState;
  /** False when the browser could not store the game. Then it is not in the history. */
  isSaved: boolean;
  onUndo: () => void;
  onResign: () => void;
  onRestart: () => void;
  onNewGame: () => void;
  /** Asks the bot again after it could not move. */
  onRetry: () => void;
}

/** The buttons under the paper, during a game and after it. */
export function GameControls({ game, isSaved, onUndo, onResign, onRestart, onNewGame, onRetry }: GameControlsProps) {
  const undo = canUndo(game);
  if (game.ending) {
    // They share one row.
    const size = undo && isSaved ? 'third' : undo || isSaved ? 'half' : '';
    return (
      <div className="controls">
        <Control icon="plus" className="main" onClick={onNewGame}>
          New game
        </Control>
        <Control icon="restart" className={size} onClick={onRestart}>
          Restart
        </Control>
        {undo && (
          <Control icon="undo" className={size} onClick={onUndo}>
            Undo move
          </Control>
        )}
        {isSaved && (
          <a className={`btn ${size}`} href={replayAddress(game.id)}>
            <Icon name="replay" />
            Replay
          </a>
        )}
      </div>
    );
  }
  return (
    <div className="controls">
      {game.status === 'stuck' && (
        <button type="button" className="btn main whole" onClick={onRetry}>
          Try again
        </button>
      )}
      <Control icon="undo" className="strong" disabled={!undo} onClick={onUndo}>
        Undo move
      </Control>
      <Control icon="flag" className="third" disabled={yourLastMove(game) < 0} data-asks="resign" onClick={onResign}>
        Resign
      </Control>
      <Control
        icon="restart"
        className="third"
        disabled={game.moves.length === 0}
        data-asks="restart"
        onClick={onRestart}
      >
        Restart
      </Control>
      <Control icon="plus" className="third" onClick={onNewGame}>
        New game
      </Control>
    </div>
  );
}
