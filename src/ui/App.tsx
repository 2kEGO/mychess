import type { GameSession } from '../core/gameSession.ts';
import { PlayScreen } from './play/PlayScreen.tsx';
import { LookOption } from './shared/LookOption.tsx';

export function App({ session }: { session: GameSession }) {
  return (
    <div className="app">
      <header className="rail">
        <div className="brand">
          <svg viewBox="0 0 26 38" aria-hidden="true">
            <path d="M1 26h11v11H1z" fill="currentColor" />
            <path d="M1 13.500h11v11H1zM1 1h11v11H1z" fill="currentColor" opacity=".32" />
            <path className="target" d="M14.250 1.750h9.500v9.500h-9.500z" />
          </svg>
          <span>
            Personal
            <br /> Chess
            <br /> Academy
          </span>
        </div>
        <LookOption />
      </header>
      <main className="stage">
        <PlayScreen session={session} />
      </main>
    </div>
  );
}
