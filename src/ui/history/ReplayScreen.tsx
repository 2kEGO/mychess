import { useEffect, useState } from 'react';
import { positionAfter } from '../../core/replay.ts';
import type { FinishedGame } from '../../core/types.ts';
import type { GameRepository } from '../../storage/gameRepository.ts';
import { HISTORY } from '../address.ts';
import { Board } from '../game/Board.tsx';
import { BoardSide } from '../game/BoardSide.tsx';
import { GameResult } from '../game/GameResult.tsx';
import { MoveList } from '../game/MoveList.tsx';
import { Icon } from '../shared/Icon.tsx';
import { COLOUR } from '../shared/words.ts';
import { exportPgn } from './files.ts';

/** The buttons that go through the game, and the keys that do the same. */
const STEPS = [
  { name: 'First position', icon: 'first', by: Number.NEGATIVE_INFINITY, key: 'Home', keyName: 'Home' },
  { name: 'Previous move', icon: 'previous', by: -1, key: 'ArrowLeft', keyName: '←' },
  { name: 'Next move', icon: 'next', by: 1, key: 'ArrowRight', keyName: '→' },
  { name: 'Last move', icon: 'last', by: Number.POSITIVE_INFINITY, key: 'End', keyName: 'End' },
] as const;

interface ReplayScreenProps {
  id: string;
  stored: GameRepository;
  /** Shows a message for some seconds. */
  say: (text: string) => void;
}

/** Finds a game in the history and replays it. */
export function ReplayScreen({ id, stored, say }: ReplayScreenProps) {
  const [game, setGame] = useState<FinishedGame | null>(null);

  useEffect(() => {
    let isWanted = true;
    // The history says so when there is nothing to show.
    const giveUp = () => isWanted && location.replace(HISTORY);
    stored.find(id).then((found) => (found ? isWanted && setGame(found) : giveUp()), giveUp);
    return () => {
      isWanted = false;
    };
  }, [id, stored]);

  return game && <Replay game={game} say={say} />;
}

/** A finished game, move by move. It begins at the end, because that is how you know the game. */
function Replay({ game, say }: { game: FinishedGame; say: (text: string) => void }) {
  const { id, you, level, moves, startedAt } = game;
  const [count, setCount] = useState(moves.length);
  const position = positionAfter(game, count);
  const after = (by: number) => Math.min(Math.max(count + by, 0), moves.length);
  const lastMove = moves[count - 1];
  const mover = count % 2 ? 'w' : 'b';

  useEffect(() => {
    function press(event: KeyboardEvent): void {
      const step = STEPS.find(({ key }) => key === event.key);
      // With Alt the left arrow is the Back button of the browser. In the look option it chooses the other look.
      const isTaken = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      if (!step || isTaken || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      setCount((count) => Math.min(Math.max(count + step.by, 0), moves.length));
    }
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [moves.length]);

  return (
    <div className="play replay">
      <BoardSide
        you={you}
        level={level}
        ending={position.ending}
        spoken={lastMove ? `Move ${Math.ceil(count / 2)}, ${COLOUR[mover]}: ${lastMove.san}` : 'First position'}
      >
        <Board key={id} position={position} moves={moves.slice(0, count)} bottom={you} />
      </BoardSide>
      <div className="side">
        <section className="sheet">
          <GameResult ending={game.ending} you={you} level={level} startedAt={startedAt} halfMoves={moves.length} />
          <MoveList moves={moves} you={you} level={level} shown={count} onChoose={setCount} />
        </section>
        <div className="controls">
          <div className="steps">
            {STEPS.map(({ name, icon, by, keyName }) => (
              <button
                key={name}
                type="button"
                className="btn"
                aria-label={name}
                title={`${name} (${keyName})`}
                aria-disabled={after(by) === count}
                onClick={() => setCount(after(by))}
              >
                <Icon name={icon} />
              </button>
            ))}
          </div>
          <a className="btn half" href={HISTORY}>
            Back to history
          </a>
          <button type="button" className="btn half" onClick={() => say(exportPgn(game))}>
            <Icon name="down" />
            Export PGN
          </button>
        </div>
      </div>
    </div>
  );
}
