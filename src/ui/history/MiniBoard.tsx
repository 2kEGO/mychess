import { piecesAfter } from '../../core/pieces.ts';
import type { Colour, Move } from '../../core/types.ts';
import { placeOf } from '../game/boardGeometry.ts';
import { PieceImage } from '../shared/PieceImage.tsx';

interface MiniBoardProps {
  moves: readonly Move[];
  /** The side at the bottom of the board. */
  bottom: Colour;
}

/** A small picture of how a game ended. It helps you recognise a game faster than a date does. */
export function MiniBoard({ moves, bottom }: MiniBoardProps) {
  return (
    <div className="mini" role="img" aria-label="Final position">
      {piecesAfter(moves).map(({ id, code, square }) => {
        const { column, row } = placeOf(square, bottom);
        return (
          <div key={id} style={{ left: `${column * 12.5}%`, top: `${row * 12.5}%` }}>
            <PieceImage code={code} />
          </div>
        );
      })}
    </div>
  );
}
