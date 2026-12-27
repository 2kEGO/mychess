import { LookOption } from './shared/LookOption.tsx';

export function App() {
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
        <section className="notice sheet">
          <h1>The frame is ready</h1>
          <p>There is nothing to play yet. The chessboard comes in milestone 2, and the bot in milestone 4.</p>
        </section>
      </main>
    </div>
  );
}
