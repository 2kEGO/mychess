import { type ChangeEvent, useEffect, useRef } from 'react';
import type { FinishedGame } from '../../core/types.ts';
import type { GameRepository } from '../../storage/gameRepository.ts';
import { PLAY, replayAddress } from '../address.ts';
import { Icon } from '../shared/Icon.tsx';
import { COLOUR, dateText, LEVEL, outcomeText, resultScore } from '../shared/words.ts';
import { backUp, exportPgn, restoreFrom } from './files.ts';
import { MiniBoard } from './MiniBoard.tsx';
import type { History } from './useHistory.ts';

interface HistoryScreenProps {
  history: History | 'unreadable' | null;
  stored: GameRepository;
  /** Whether you are in the middle of a game. */
  isPlaying: boolean;
  /** The end of the list has come close, and there are more games. */
  onMore: () => void;
  /** Shows a message for some seconds. */
  say: (text: string) => void;
}

/** All games that have ended, the newest first. */
export function HistoryScreen({ history, stored, isPlaying, onMore, say }: HistoryScreenProps) {
  const screen = useRef<HTMLElement>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const hasGames = history !== null && history !== 'unreadable' && history.total > 0;
  /** The link of the game that you replayed last. */
  const replayed = useRef<HTMLElement>(null);

  // Every time the screen opens. The keyboard goes on where you left it, and the keys that scroll a page work at once.
  useEffect(() => {
    const place = replayed.current?.isConnected ? replayed.current : screen.current;
    place?.focus({ preventScroll: true });
  }, []);

  async function restore({ target }: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = target.files?.[0];
    if (!file) return;
    // Otherwise choosing the same file again would not count as a change.
    target.value = '';
    say('Restoring your games');
    say(await restoreFrom(file, stored));
  }

  return (
    <section className="history" ref={screen} tabIndex={-1}>
      <header>
        <h1>Game history</h1>
        <button type="button" className="btn" disabled={!hasGames} onClick={async () => say(await backUp(stored))}>
          <Icon name="down" />
          Back up games
        </button>
        <button type="button" className="btn" onClick={() => chooser.current?.click()}>
          <Icon name="up" />
          Restore backup
        </button>
        <input type="file" accept=".json" hidden ref={chooser} onChange={restore} />
      </header>
      {history === 'unreadable' ? (
        <div className="sheet empty">
          <h2>Your games can’t be shown</h2>
          <p>The browser doesn’t let the app read what it has stored. Allow this site to keep data, then refresh.</p>
        </div>
      ) : history?.total === 0 ? (
        <div className="sheet empty">
          <h2>No finished games yet</h2>
          <p>
            Games appear here when they end by checkmate, resignation or a draw. You can then replay them or save them
            as PGN files.
          </p>
          <a className="btn main" href={PLAY}>
            {!isPlaying && <Icon name="plus" />}
            {isPlaying ? 'Keep playing' : 'New game'}
          </a>
        </div>
      ) : (
        history && (
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  <th>Final position</th>
                  <th>Result</th>
                  <th>You played</th>
                  <th>Opponent</th>
                  <th className="number">Moves</th>
                  <th>Date</th>
                  <th>
                    <span className="vh">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {history.games.map((game) => (
                  <GameRow
                    key={game.id}
                    game={game}
                    onExport={() => say(exportPgn(game))}
                    onReplay={(link) => {
                      replayed.current = link;
                    }}
                  />
                ))}
              </tbody>
            </table>
            {history.games.length < history.total && <ListEnd key={history.games.length} onReached={onMore} />}
          </div>
        )
      )}
    </section>
  );
}

interface GameRowProps {
  game: FinishedGame;
  onExport: () => void;
  onReplay: (link: HTMLElement) => void;
}

function GameRow({ game, onExport, onReplay }: GameRowProps) {
  const { id, ending, you, level, moves, startedAt } = game;
  const { head, why } = outcomeText(ending, you);
  const points = resultScore(ending.winner)[you];
  return (
    <tr>
      <td>
        <MiniBoard moves={moves} bottom={you} />
      </td>
      <td>
        <div className="outcome">
          <span className="points" data-points={points}>
            {points}
          </span>
          <div>
            <b>{head}</b>
            <span>{why}</span>
          </div>
        </div>
      </td>
      <td>{COLOUR[you]}</td>
      <td>{LEVEL[level]}</td>
      <td className="number">{Math.ceil(moves.length / 2)}</td>
      <td>{dateText(startedAt)}</td>
      <td>
        <div className="actions">
          <a className="btn" href={replayAddress(id)} onClick={(event) => onReplay(event.currentTarget)}>
            <Icon name="replay" />
            Replay
          </a>
          <button type="button" className="btn quiet" onClick={onExport}>
            <Icon name="down" />
            Export PGN
          </button>
        </div>
      </td>
    </tr>
  );
}

/** Stands at the end of the list and says when you have almost scrolled there. */
function ListEnd({ onReached }: { onReached: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const watcher = new IntersectionObserver((seen) => seen.some((end) => end.isIntersecting) && onReached(), {
      root: end.current?.closest('.history'),
      rootMargin: '800px',
    });
    if (end.current) watcher.observe(end.current);
    return () => watcher.disconnect();
  }, [onReached]);
  return <div ref={end} />;
}
