import type { ReactNode } from 'react';
import type { Colour, Ending, Level } from '../../core/types.ts';
import { botName, resultScore } from '../shared/words.ts';
import { PlayerStrip } from './PlayerStrip.tsx';

const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

interface BoardSideProps {
  /** Your side is at the bottom. */
  you: Colour;
  level: Level;
  /** Once the game has ended, the points stand beside the names. */
  ending: Ending | null;
  /** What the lines of the players say besides their names, for example that the bot is thinking. */
  botState?: ReactNode;
  yourState?: ReactNode;
  /** The evaluation bar, if there is one. */
  bar?: ReactNode;
  /** What just happened, for people who cannot see the board. */
  spoken: string;
  /** The board itself. */
  children: ReactNode;
}

/** The board in its frame, with the letters and numbers around it and a line for each player. */
export function BoardSide({ you, level, ending, botState, yourState, bar, spoken, children }: BoardSideProps) {
  const bot = you === 'w' ? 'b' : 'w';
  const score = ending && resultScore(ending.winner);
  return (
    <div className="boardside">
      <PlayerStrip colour={bot} name={botName(level)} points={score?.[bot]}>
        {botState}
      </PlayerStrip>
      <div className={bar ? 'slab' : 'slab no-bar'}>
        {bar}
        <div className="ranks" aria-hidden="true">
          {(you === 'w' ? RANKS : RANKS.toReversed()).map((rank) => (
            <span key={rank}>{rank}</span>
          ))}
        </div>
        {children}
        <div className="files" aria-hidden="true">
          {(you === 'w' ? FILES : FILES.toReversed()).map((file) => (
            <span key={file}>{file}</span>
          ))}
        </div>
      </div>
      <PlayerStrip colour={you} name="You" points={score?.[you]}>
        {yourState}
      </PlayerStrip>
      <p className="vh" role="status">
        {spoken}
      </p>
    </div>
  );
}
