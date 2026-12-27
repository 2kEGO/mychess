import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChessRules } from '../../core/chessRules.ts';
import type { GameSession, GameState } from '../../core/gameSession.ts';
import type { GameSetup } from '../../core/types.ts';
import { NewGame } from '../new-game/NewGame.tsx';
import { botName } from '../shared/words.ts';
import { Board } from './Board.tsx';
import { GamePanel } from './GamePanel.tsx';
import { PlayerStrip } from './PlayerStrip.tsx';

const START = new ChessRules().position();
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

/** What the bot just played, for people who cannot see the board. */
function spoken({ you, level, turn, moves, check, ending }: GameState): string {
  const last = moves.at(-1);
  if (!last || turn !== you) return '';
  const next = ending ? '' : check ? ' You’re in check.' : ' Your move.';
  return `${botName(level)} played ${last.san}.${next}`;
}

export function PlayScreen({ session }: { session: GameSession }) {
  const game = useSyncExternalStore(session.subscribe, session.getState);
  const [setup, setSetup] = useState<GameSetup>({ you: 'w', level: 'medium' });
  const [choosing, setChoosing] = useState(true);
  const screen = useRef<HTMLDivElement>(null);

  function focusOn(selector: string): void {
    screen.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }
  const focusBoard = () => focusOn('.squares [tabindex="0"]');

  // The button that switches between the panels disappears with its panel, so the focus moves on.
  const wasChoosing = useRef(choosing);
  useEffect(() => {
    if (wasChoosing.current === choosing) return;
    wasChoosing.current = choosing;
    if (choosing) focusOn('.setup input:checked');
    else focusBoard();
  });

  // While you choose, the board already shows how the new game will begin.
  const preview: GameState = { ...START, ...setup, id: `new ${setup.you}`, status: 'you', moves: [] };
  const shown = choosing || !game ? preview : game;
  const status = choosing ? null : shown.status;
  const { you, level, moves, check } = shown;
  const bot = you === 'w' ? 'b' : 'w';
  // There is only something to lose once you have made a move yourself.
  const running = game !== null && !game.ending && game.moves.length > (game.you === 'w' ? 0 : 1);

  function openNewGame(): void {
    setSetup({ you, level });
    setChoosing(true);
  }

  function startGame(): void {
    session.start(setup);
    setChoosing(false);
  }

  function retry(): void {
    session.retry();
    focusBoard();
  }

  return (
    <div className={choosing ? 'play choosing' : 'play'} ref={screen}>
      <div className="boardside">
        <PlayerStrip colour={bot} name={botName(level)}>
          {status === 'bot' && (
            <span className="state wait">
              {check ? 'In check, thinking' : 'Thinking'}
              <span className="dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </span>
          )}
        </PlayerStrip>
        <div className="slab">
          <div className="ranks" aria-hidden="true">
            {(you === 'w' ? RANKS : RANKS.toReversed()).map((rank) => (
              <span key={rank}>{rank}</span>
            ))}
          </div>
          <Board
            key={shown.id}
            position={shown}
            moves={moves}
            bottom={you}
            movable={status === 'you' ? you : null}
            onMove={session.play}
          />
          <div className="files" aria-hidden="true">
            {(you === 'w' ? FILES : FILES.toReversed()).map((file) => (
              <span key={file}>{file}</span>
            ))}
          </div>
        </div>
        <PlayerStrip colour={you} name="You">
          {status === 'you' && (
            <span className={check ? 'state alert' : 'state go'}>{check ? 'You’re in check' : 'Your move'}</span>
          )}
        </PlayerStrip>
        <p className="vh" role="status">
          {spoken(shown)}
        </p>
      </div>
      {choosing ? (
        <NewGame
          setup={setup}
          onChange={setSetup}
          onStart={startGame}
          onKeep={running ? () => setChoosing(false) : undefined}
        />
      ) : (
        <GamePanel game={shown} onNewGame={openNewGame} onRetry={retry} />
      )}
    </div>
  );
}
