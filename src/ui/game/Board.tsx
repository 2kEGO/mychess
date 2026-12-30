import { type CSSProperties, type KeyboardEvent, useRef, useState } from 'react';
import { piecesAfter } from '../../core/pieces.ts';
import type { Colour, Move, MoveChoice, Position, Promotion, Square } from '../../core/types.ts';
import { PieceImage } from '../shared/PieceImage.tsx';
import { pieceName } from '../shared/words.ts';
import { placeOf, squareAt } from './boardGeometry.ts';
import { PromotionPicker } from './PromotionPicker.tsx';
import { useDragging } from './useDragging.ts';

/** Column and row of all 64 places on the screen, from the top left to the bottom right. */
const PLACES = Array.from({ length: 64 }, (_, index) => ({ column: index % 8, row: Math.floor(index / 8) }));

const ARROWS: Record<string, { right: number; down: number }> = {
  ArrowLeft: { right: -1, down: 0 },
  ArrowRight: { right: 1, down: 0 },
  ArrowUp: { right: 0, down: -1 },
  ArrowDown: { right: 0, down: 1 },
};

interface BoardProps {
  position: Position;
  /** The moves that led to this position. */
  moves: readonly Move[];
  /** The side at the bottom of the board. */
  bottom: Colour;
  /** The side whose pieces can be picked up now. */
  movable?: Colour | null;
  /** Left out when the board is only there to look at. */
  onMove?: (choice: MoveChoice) => void;
}

/** The squares and the pieces. Pieces move by dragging, by clicking or tapping, and with the keyboard. */
export function Board({ position, moves, bottom, movable = null, onMove }: BoardProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [promoting, setPromoting] = useState<{ from: Square; to: Square } | null>(null);
  /** The one square the Tab key stops at. The arrow keys move it. */
  const [cursor, setCursor] = useState<Square>(bottom === 'w' ? 'e2' : 'e7');
  const wasSelected = useRef(false);
  const element = useRef<HTMLDivElement>(null);

  // A selection belongs to one position. When the position changes, it is gone.
  const [selectedIn, setSelectedIn] = useState(position.fen);
  if (selectedIn !== position.fen) {
    setSelectedIn(position.fen);
    setSelected(null);
    setPromoting(null);
  }

  const pieces = piecesAfter(moves);
  const pieceOn = new Map(pieces.map(({ square, code }) => [square, code]));
  const lastMove = moves.at(-1);
  const winner = position.ending?.winner;
  /** The king of the side that lost lies down, as at a real board. */
  const fallen = winner && `${winner === 'w' ? 'b' : 'w'}K`;
  const targets = new Map(
    position.legalMoves.filter((move) => move.from === selected).map((move) => [move.to, move.capture]),
  );
  const isMovable = (square: Square) => movable !== null && pieceOn.get(square)?.charAt(0) === movable;

  /** Plays the move if it is legal, or asks for a piece first. Says whether the move was played. */
  function tryMove(from: Square, to: Square): boolean {
    const legal = position.legalMoves.filter((move) => move.from === from && move.to === to);
    if (legal.length > 1) setPromoting({ from, to });
    if (legal.length !== 1) return false;
    onMove?.({ from, to });
    return true;
  }

  function press(square: Square): boolean {
    setCursor(square);
    if (selected && targets.has(square)) {
      tryMove(selected, square);
      return false;
    }
    wasSelected.current = square === selected;
    setSelected(isMovable(square) ? square : null);
    return isMovable(square);
  }

  /** A second click on the selected piece puts it down. */
  function tap(): void {
    if (wasSelected.current) setSelected(null);
  }

  const { handlers, putBack } = useDragging({ bottom, onPress: press, onTap: tap, onDrop: tryMove });

  function focusSquare(square: Square): void {
    element.current?.querySelector<HTMLElement>(`[data-square="${square}"]`)?.focus({ preventScroll: true });
  }

  function closePicker(promotion?: Promotion): void {
    if (promoting && promotion) onMove?.({ ...promoting, promotion });
    setPromoting(null);
    setSelected(null);
    focusSquare(cursor);
  }

  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (promoting) closePicker();
      else {
        putBack();
        setSelected(null);
      }
    }
    const arrow = ARROWS[event.key];
    if (!arrow || promoting) return;
    event.preventDefault();
    const { column, row } = placeOf(cursor, bottom);
    const next = squareAt(column + arrow.right, row + arrow.down, bottom);
    if (next) focusSquare(next);
  }

  function describe(square: Square): string {
    const code = pieceOn.get(square);
    return [square, code && pieceName(code), targets.has(square) && 'legal move'].filter(Boolean).join(', ');
  }

  function classes(square: Square, isLight: boolean): string {
    const names = {
      light: isLight,
      dark: !isLight,
      last: square === lastMove?.from || square === lastMove?.to,
      check: square === position.check,
      movable: isMovable(square),
      selected: square === selected,
      target: targets.has(square),
      capture: targets.get(square),
    };
    return ['sq', ...Object.entries(names).flatMap(([name, on]) => (on ? name : []))].join(' ');
  }

  function pickerPlace(square: Square): CSSProperties {
    const { column, row } = placeOf(square, bottom);
    return { left: `${column * 12.5}%`, ...(row === 0 ? { top: 0 } : { bottom: 0 }) };
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for forms, this is a chessboard
    <div className="board" role="group" aria-label="Chessboard" ref={element} onKeyDown={handleKey}>
      <div className="squares" {...handlers}>
        {PLACES.map(({ column, row }) => {
          const square = squareAt(column, row, bottom) as Square;
          return (
            <button
              key={square}
              type="button"
              className={classes(square, (column + row) % 2 === 0)}
              data-square={square}
              tabIndex={square === cursor ? 0 : -1}
              aria-label={describe(square)}
              aria-pressed={square === selected}
              disabled={!onMove}
              onFocus={() => setCursor(square)}
              // The mouse and fingers are followed by useDragging. A click without them comes from the keyboard.
              onClick={(event) => event.detail === 0 && press(square) && tap()}
            />
          );
        })}
        {pieces.map(({ id, code, square }) => {
          const { column, row } = placeOf(square, bottom);
          return (
            <div
              key={id}
              className="pc"
              data-piece={code}
              data-at={square}
              data-fallen={code === fallen || undefined}
              style={{ transform: `translate(${column * 100}%, ${row * 100}%)` }}
            >
              <PieceImage code={code} />
            </div>
          );
        })}
      </div>
      {promoting && movable && (
        <PromotionPicker
          colour={movable}
          style={pickerPlace(promoting.to)}
          onChoose={closePicker}
          onCancel={() => closePicker()}
        />
      )}
    </div>
  );
}
