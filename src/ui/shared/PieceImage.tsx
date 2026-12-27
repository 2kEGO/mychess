import type { PieceCode } from '../../core/types.ts';

/** The drawings in the folder "pieces". Replace those 12 files to change the look of the pieces. */
const drawings = import.meta.glob<string>('./pieces/*.svg', { eager: true, import: 'default' });

/** Only a picture: whatever shows it must also say in words which piece it is. */
export function PieceImage({ code }: { code: PieceCode }) {
  return <img className="piece" src={drawings[`./pieces/${code}.svg`]} alt="" draggable={false} decoding="sync" />;
}
