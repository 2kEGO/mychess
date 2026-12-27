import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChessRules } from '../../core/chessRules.ts';
import type { GameSession, GameState } from '../../core/gameSession.ts';
import type { Colour, GameSetup } from '../../core/types.ts';
import { NewGame } from '../new-game/NewGame.tsx';
import { Icon } from '../shared/Icon.tsx';
import { botName, endingText } from '../shared/words.ts';
import { Board } from './Board.tsx';
import { PlayerStrip } from './PlayerStrip.tsx';

const START = new ChessRules().position();
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function PlayScreen({ session }: { session: GameSession }) {
  const game = useSyncExternalStore(session.subscribe, session.getState);
  const [setup, setSetup] = useState<GameSetup>({ you: 'w', level: 'medium' });
  const [choosing, setChoosing] = useState(true);
  const screen = useRef<HTMLDivElement>(null);

  // The button that switches between the panels disappears with its panel, so the focus moves on.
  const wasChoosing = useRef(choosing);
  useEffect(() => {
    if (wasChoosing.current === choosing) return;
    wasChoosing.current = choosing;
    const next = choosing ? '.setup input:checked' : '.squares [tabindex="0"]';
    screen.current?.querySelector<HTMLElement>(next)?.focus({ preventScroll: true });
  }, [choosing]);

  // While you choose, the board already shows how the new game will begin.
  const preview: GameState = { ...START, ...setup, id: `new ${setup.you}`, moves: [] };
  const shown = choosing || !game ? preview : game;
  const running = game !== null && game.moves.length > 0 && !game.ending;
  const { you, moves, ending } = shown;
  const bot = you === 'w' ? 'b' : 'w';
  const ended = ending && endingText(ending, you, moves.length);

  function openNewGame({ you, level }: GameSetup): void {
    setSetup({ you, level });
    setChoosing(true);
  }

  function startGame(): void {
    session.start(setup);
    setChoosing(false);
  }

  function state(colour: Colour) {
    if (choosing || ending || shown.turn !== colour) return null;
    if (shown.check) return <span className="state alert">{colour === you ? 'You’re in check' : 'In check'}</span>;
    return colour === you && <span className="state go">Your move</span>;
  }

  return (
    <div className={choosing ? 'play choosing' : 'play'} ref={screen}>
      <div className="boardside">
        <PlayerStrip colour={bot} name={botName(shown.level)}>
          {state(bot)}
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
            movable={choosing || ending ? null : shown.turn}
            onMove={session.play}
          />
          <div className="files" aria-hidden="true">
            {(you === 'w' ? FILES : FILES.toReversed()).map((file) => (
              <span key={file}>{file}</span>
            ))}
          </div>
        </div>
        <PlayerStrip colour={you} name="You">
          {state(you)}
        </PlayerStrip>
      </div>
      {choosing ? (
        <NewGame
          setup={setup}
          onChange={setSetup}
          onStart={startGame}
          onKeep={running ? () => setChoosing(false) : undefined}
        />
      ) : (
        <div className="side">
          <section className="notice sheet">
            <h1>{ended ? ended.head : 'No bot yet'}</h1>
            <p>{ended ? ended.why : 'You move both sides for now. The bot comes in milestone 4.'}</p>
          </section>
          <div className="controls">
            <button type="button" className="btn" onClick={() => openNewGame(shown)}>
              <Icon name="plus" />
              New game
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
