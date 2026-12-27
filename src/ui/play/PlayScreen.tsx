import { useSyncExternalStore } from 'react';
import type { GameSession } from '../../core/gameSession.ts';
import type { Colour } from '../../core/types.ts';
import { COLOUR, endingText } from '../shared/words.ts';
import { Board } from './Board.tsx';
import { PlayerStrip } from './PlayerStrip.tsx';

const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function PlayScreen({ session }: { session: GameSession }) {
  const game = useSyncExternalStore(session.subscribe, session.getState);
  const ended = game.ending && endingText(game.ending, game.moves.length);

  const strip = (colour: Colour) => (
    <PlayerStrip colour={colour} name={COLOUR[colour]}>
      {!game.ending &&
        game.turn === colour &&
        (game.check ? (
          <span className="state alert">In check</span>
        ) : (
          <span className="state go">{COLOUR[colour]} to move</span>
        ))}
    </PlayerStrip>
  );

  return (
    <div className="play">
      <div className="boardside">
        {strip('b')}
        <div className="slab">
          <div className="ranks" aria-hidden="true">
            {RANKS.map((rank) => (
              <span key={rank}>{rank}</span>
            ))}
          </div>
          <Board
            position={game}
            moves={game.moves}
            bottom="w"
            movable={game.ending ? null : game.turn}
            onMove={session.play}
          />
          <div className="files" aria-hidden="true">
            {FILES.map((file) => (
              <span key={file}>{file}</span>
            ))}
          </div>
        </div>
        {strip('w')}
      </div>
      <section className="notice sheet">
        <h1>{ended ? ended.head : 'Try the rules'}</h1>
        <p>
          {ended ? ended.why : 'You move both sides for now. New Game comes in milestone 3, the bot in milestone 4.'}
        </p>
      </section>
    </div>
  );
}
