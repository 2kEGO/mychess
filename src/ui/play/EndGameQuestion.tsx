/** An action that ends a running game, and therefore asks first. */
export type Question = 'resign' | 'restart';

const WORDS = {
  resign: { title: 'Resign this game?', note: 'It counts as a loss and can’t be undone.', yes: 'Resign' },
  restart: { title: 'Restart this game?', note: 'The moves so far won’t be saved.', yes: 'Restart game' },
} as const;

/** Whoever presses Enter without reading keeps the game. */
function startHere(button: HTMLButtonElement | null): void {
  button?.focus({ preventScroll: true });
}

interface EndGameQuestionProps {
  question: Question;
  onYes: () => void;
  onKeep: () => void;
}

/** Takes the place of the buttons, so the board stays visible while you decide. */
export function EndGameQuestion({ question, onYes, onKeep }: EndGameQuestionProps) {
  const { title, note, yes } = WORDS[question];
  return (
    <div
      className="controls"
      role="alertdialog"
      aria-labelledby="question"
      aria-describedby="question-note"
      onKeyDown={(event) => event.key === 'Escape' && onKeep()}
    >
      <p className="ask">
        <b id="question">{title}</b>
        <span id="question-note">{note}</span>
      </p>
      {/* It appears under the mouse, so the second half of a double click must not end the game. */}
      <button type="button" className="btn danger half" onClick={(event) => event.detail < 2 && onYes()}>
        {yes}
      </button>
      <button type="button" className="btn half" ref={startHere} onClick={onKeep}>
        Keep playing
      </button>
    </div>
  );
}
