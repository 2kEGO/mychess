import type { ReactNode } from 'react';
import type { Colour, Ending, Level } from '../../core/types.ts';
import { botName, COLOUR, dateText, endingText, resultScore } from '../shared/words.ts';

interface GameResultProps {
  ending: Ending;
  you: Colour;
  level: Level;
  startedAt: number;
  /** The moves of both players. */
  halfMoves: number;
  /** Anything else that has to be said. */
  children?: ReactNode;
}

/** How a finished game ended, and the facts about it. */
export function GameResult({ ending, you, level, startedAt, halfMoves, children }: GameResultProps) {
  const { head, why } = endingText(ending, you, halfMoves);
  const facts = [
    ['You played', COLOUR[you]],
    ['Opponent', botName(level)],
    ['Moves', Math.ceil(halfMoves / 2)],
    ['Date', dateText(startedAt)],
  ];
  return (
    <div className="notice result">
      <div className="top">
        <h1>{head}</h1>
        <span className="score">{resultScore(ending.winner).text}</span>
      </div>
      <p>{why}</p>
      <dl>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}
