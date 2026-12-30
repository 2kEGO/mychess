import { useEffect, useRef } from 'react';
import type { Colour, Level, Move } from '../../core/types.ts';
import { botName, COLOUR } from '../shared/words.ts';

/** Like a printed scoresheet, the paper has empty rows too. This many are enough for a very high screen. */
const PRINTED = Array.from({ length: 80 }, (_, i) => i + 1);

/** Scrolls only as far as needed to see the row of this move, together with its neighbours if there is room for them. */
function showMove(list: HTMLElement | null, move: number): void {
  const row = list?.querySelector('li');
  if (!list || !row) return;
  const height = row.offsetHeight;
  const top = Math.floor(move / 2) * height;
  const beside = list.clientHeight < 3 * height ? 0 : height;
  const least = top + height + beside - list.clientHeight;
  list.scrollTop = Math.min(Math.max(list.scrollTop, least), top - beside);
}

interface MoveListProps {
  moves: readonly Move[];
  you: Colour;
  level: Level;
  /** How many moves have been made in the position on the board. */
  shown: number;
  /** The game still goes on, so there is a place for the next move. */
  goesOn?: boolean;
  /** Shows the position after this many moves. Left out when the moves are only there to read. */
  onChoose?: (count: number) => void;
}

/** The moves of the game as on a scoresheet: White in the left column, Black in the right one. */
export function MoveList({ moves, you, level, shown, goesOn = false, onChoose }: MoveListProps) {
  const list = useRef<HTMLOListElement>(null);
  const rows = Math.ceil((moves.length + (goesOn ? 1 : 0)) / 2);
  const last = shown - 1;

  useEffect(() => {
    const show = () => showMove(list.current, last);
    show();
    // Somebody who goes through the moves with the keyboard stays on the chosen one.
    if (list.current?.contains(document.activeElement))
      list.current.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    // The list gets lower in a smaller window, and when a message appears above it.
    const watcher = new ResizeObserver(show);
    if (list.current) watcher.observe(list.current);
    return () => watcher.disconnect();
  }, [last]);

  const cell = (index: number) => {
    const move = moves[index];
    const isLast = index === last || undefined;
    if (!move) return <span className={goesOn && index === moves.length ? 'mv next' : 'mv'} />;
    if (!onChoose)
      return (
        <span className="mv" aria-current={isLast}>
          {move.san}
        </span>
      );
    return (
      <button
        type="button"
        className="mv"
        aria-current={isLast}
        // The Tab key stops at one move only. The arrow keys go on from there.
        tabIndex={index === Math.max(0, last) ? 0 : -1}
        onClick={() => onChoose(index + 1)}
      >
        {move.san}
      </button>
    );
  };

  return (
    <>
      <div className="cols heads">
        <div />
        {(['w', 'b'] as const).map((side) => (
          <div key={side}>
            <span>{COLOUR[side]}</span>
            <b>{side === you ? 'You' : botName(level)}</b>
          </div>
        ))}
      </div>
      <div className="moves">
        <ol ref={list} aria-label="Moves">
          {Array.from({ length: rows }, (_, row) => row).map((row) => (
            <li key={row} className="cols">
              <span className="n">{row + 1}</span>
              {cell(row * 2)}
              {cell(row * 2 + 1)}
            </li>
          ))}
          <li className="empty" aria-hidden="true">
            {PRINTED.slice(rows).map((number) => (
              <div key={number} className="cols">
                <span className="n">{number}</span>
                <span />
                <span />
              </div>
            ))}
          </li>
        </ol>
      </div>
    </>
  );
}
