import type { Colour, Square } from '../../core/types.ts';

const FILES = 'abcdefgh';

/** Column and row of a square on the screen, counted from the top left corner. */
export function placeOf(square: Square, bottom: Colour): { column: number; row: number } {
  const file = FILES.indexOf(square.charAt(0));
  const rank = Number(square.charAt(1));
  return bottom === 'w' ? { column: file, row: 8 - rank } : { column: 7 - file, row: rank - 1 };
}

/** The square at this column and row on the screen, or null beside the board. */
export function squareAt(column: number, row: number, bottom: Colour): Square | null {
  if (column < 0 || column > 7 || row < 0 || row > 7) return null;
  const [file, rank] = bottom === 'w' ? [column, 8 - row] : [7 - column, row + 1];
  return `${FILES.charAt(file)}${rank}` as Square;
}
