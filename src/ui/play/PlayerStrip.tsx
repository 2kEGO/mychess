import type { ReactNode } from 'react';
import type { Colour } from '../../core/types.ts';
import { PieceImage } from '../shared/PieceImage.tsx';
import { COLOUR } from '../shared/words.ts';

interface PlayerStripProps {
  colour: Colour;
  name: string;
  /** What this player has to know now, for example that it is their turn. */
  children?: ReactNode;
}

/** The line above or below the board: who plays this side, and whose turn it is. */
export function PlayerStrip({ colour, name, children }: PlayerStripProps) {
  return (
    <div className="strip">
      <span className={colour === 'b' ? 'tile black' : 'tile'}>
        <PieceImage code={`${colour}K`} />
      </span>
      <span className="who">
        <b>{name}</b>
        <span>playing {COLOUR[colour]}</span>
      </span>
      {children}
    </div>
  );
}
