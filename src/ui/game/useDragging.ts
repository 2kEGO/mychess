import { type MouseEvent, type PointerEvent, useRef } from 'react';
import type { Colour, Square } from '../../core/types.ts';
import { placeOf, squareAt } from './boardGeometry.ts';

/** How far the mouse may slip, in pixels, before a click counts as dragging. */
const SLIP = 5;

interface DraggingOptions {
  /** The side at the bottom of the board. */
  bottom: Colour;
  /** A square was pressed. Returns true when there is a piece on it that can be picked up. */
  onPress: (square: Square) => boolean;
  /** The press ended where it began: a click or a tap. */
  onTap: () => void;
  /** The piece was let go on another square. Returns true when it can stay there. */
  onDrop: (from: Square, to: Square) => boolean;
}

interface Hand {
  pointer: number;
  board: HTMLElement;
  from: Square;
  startX: number;
  startY: number;
  piece: HTMLElement;
  dragging: boolean;
}

type Pointer = PointerEvent<HTMLElement>;

/**
 * Follows the mouse, a pen or a finger over the board.
 *
 * The square under the piece is worked out from the release itself, and the piece is moved directly instead of through
 * React. That way a fast hand can never drop a piece on the square it was over a moment earlier.
 */
export function useDragging({ bottom, onPress, onTap, onDrop }: DraggingOptions) {
  const hand = useRef<Hand | null>(null);

  function squareUnder(event: Pointer): Square | null {
    const { left, top, width } = event.currentTarget.getBoundingClientRect();
    const size = width / 8;
    return squareAt(Math.floor((event.clientX - left) / size), Math.floor((event.clientY - top) / size), bottom);
  }

  function markTarget(board: HTMLElement, square: Square | null): void {
    board.querySelector('[data-over]')?.removeAttribute('data-over');
    if (square) board.querySelector(`[data-square="${square}"]`)?.setAttribute('data-over', '');
  }

  function press(event: Pointer): void {
    if (event.button !== 0 || hand.current) return;
    const board = event.currentTarget;
    const from = squareUnder(event);
    if (!from || !onPress(from)) return;
    const piece = board.querySelector<HTMLElement>(`[data-at="${from}"]`);
    if (!piece) return;
    // From here on the board receives every movement, also when the mouse leaves it.
    board.setPointerCapture(event.pointerId);
    const [startX, startY] = [event.clientX, event.clientY];
    hand.current = { pointer: event.pointerId, board, from, startX, startY, piece, dragging: false };
  }

  function follow(event: Pointer): void {
    const held = hand.current;
    if (!held || held.pointer !== event.pointerId) return;
    if (!held.dragging && Math.hypot(event.clientX - held.startX, event.clientY - held.startY) < SLIP) return;
    const { left, top, width } = held.board.getBoundingClientRect();
    const size = width / 8;
    const { column, row } = placeOf(held.from, bottom);
    const [x, y] = [event.clientX - left - (column + 0.5) * size, event.clientY - top - (row + 0.5) * size];
    held.dragging = true;
    held.piece.setAttribute('data-lifted', '');
    held.piece.style.translate = `${x}px ${y}px`;
    held.board.setAttribute('data-dragging', '');
    markTarget(held.board, squareUnder(event));
  }

  /** Takes the piece out of the hand. It glides back to its square, unless it stays where it was let go. */
  function letGo(stays: boolean): void {
    if (!hand.current) return;
    const { board, piece } = hand.current;
    hand.current = null;
    board.removeAttribute('data-dragging');
    markTarget(board, null);
    piece.removeAttribute('data-lifted');
    piece.style.translate = '';
    if (!stays) return;
    // The piece is already there, so this once it must not glide from its old square.
    piece.setAttribute('data-still', '');
    requestAnimationFrame(() => {
      piece.getBoundingClientRect();
      piece.removeAttribute('data-still');
    });
  }

  function release(event: Pointer): void {
    if (hand.current?.pointer !== event.pointerId) return;
    follow(event);
    const { from, dragging } = hand.current;
    const to = squareUnder(event);
    letGo(dragging && to !== null && to !== from && onDrop(from, to));
    if (!dragging) onTap();
  }

  function cancel(event: Pointer): void {
    if (hand.current?.pointer === event.pointerId) letGo(false);
  }

  return {
    /** For the element that holds the squares and the pieces. */
    handlers: {
      onPointerDown: press,
      // A movement without a pressed button means that the release was missed, for example behind another window.
      onPointerMove: (event: Pointer) => (event.buttons === 0 ? cancel(event) : follow(event)),
      onPointerUp: release,
      onPointerCancel: cancel,
      // Holding a finger on a piece would open the menu of the browser.
      onContextMenu: (event: MouseEvent) => event.preventDefault(),
    },
    /** Puts a dragged piece back on its square. */
    putBack: () => letGo(false),
  };
}
