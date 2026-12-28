import type { ReactNode } from 'react';
import { LookOption } from './shared/LookOption.tsx';

/** The frame around every screen. */
export function App({ children }: { children: ReactNode }) {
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
      <main className="stage">{children}</main>
    </div>
  );
}
