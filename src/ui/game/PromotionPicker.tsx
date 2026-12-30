import { type CSSProperties, useRef } from 'react';
import type { Colour, Promotion } from '../../core/types.ts';
import { Icon } from '../shared/Icon.tsx';
import { PieceImage } from '../shared/PieceImage.tsx';

const PIECES = [
  { promotion: 'q', code: 'Q', name: 'queen', title: 'Queen' },
  { promotion: 'r', code: 'R', name: 'rook', title: 'Rook' },
  { promotion: 'b', code: 'B', name: 'bishop', title: 'Bishop' },
  { promotion: 'n', code: 'N', name: 'knight', title: 'Knight' },
] as const;

/** The queen is the usual choice, so with the keyboard Enter is enough. */
function startOnFirst(dialog: HTMLDialogElement | null): void {
  dialog?.querySelector('button')?.focus({ preventScroll: true });
}

interface PromotionPickerProps {
  colour: Colour;
  /** Puts the list on the column of the pawn. */
  style: CSSProperties;
  onChoose: (promotion: Promotion) => void;
  onCancel: () => void;
}

/** The list of pieces a pawn can become. It opens on the promotion square, queen first. */
export function PromotionPicker({ colour, style, onChoose, onCancel }: PromotionPickerProps) {
  /** On a touch screen, the tap that opened the list also ends on it. Only a press that starts here may choose. */
  const pressed = useRef(false);
  return (
    <div
      className="picker"
      onPointerDown={(event) => {
        pressed.current = true;
        if (event.target === event.currentTarget) onCancel();
      }}
      onClickCapture={(event) => {
        const fromKeyboard = event.detail === 0;
        if (!pressed.current && !fromKeyboard) event.stopPropagation();
      }}
    >
      <dialog open aria-label="Choose a piece" style={style} ref={startOnFirst}>
        {PIECES.map(({ promotion, code, name, title }) => (
          <button
            key={promotion}
            type="button"
            aria-label={`Promote to ${name}`}
            title={title}
            onClick={() => onChoose(promotion)}
          >
            <PieceImage code={`${colour}${code}`} />
          </button>
        ))}
        <button type="button" className="cancel" aria-label="Cancel promotion" title="Cancel" onClick={onCancel}>
          <Icon name="close" />
        </button>
      </dialog>
    </div>
  );
}
