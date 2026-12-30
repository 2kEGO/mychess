import { type ReactNode, useEffect, useRef } from 'react';
import { HISTORY, PLAY, pageAt } from './address.ts';
import { Icon } from './shared/Icon.tsx';
import { LookOption } from './shared/LookOption.tsx';

interface AppProps {
  /** Which screen is shown. Left out when you cannot go anywhere: then there is no menu. */
  address?: string;
  children: ReactNode;
}

/** The frame around every screen. */
export function App({ address, children }: AppProps) {
  const stage = useRef<HTMLElement>(null);
  const lastAddress = useRef(address);
  const isPlay = address !== undefined && pageAt(address).name === 'play';

  useEffect(() => {
    if (lastAddress.current === address) return;
    lastAddress.current = address;
    // As on any new page, the keyboard goes on in the new screen, unless that has chosen a better place already.
    const focused = document.activeElement;
    if (!stage.current?.contains(focused) || !focused?.checkVisibility()) stage.current?.focus();
  }, [address]);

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
        {address !== undefined && (
          <nav className="menu" aria-label="Main">
            <a href={PLAY} aria-current={isPlay ? 'page' : undefined}>
              <Icon name="board" />
              Play
            </a>
            <a href={HISTORY} aria-current={isPlay ? undefined : 'page'}>
              <Icon name="history" />
              History
            </a>
          </nav>
        )}
        <LookOption />
      </header>
      <main className="stage" ref={stage} tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
