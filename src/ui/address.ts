import { useSyncExternalStore } from 'react';

/** What the window shows: the game, the history, or one game of the history to replay. */
export type Page = { name: 'play' | 'history' } | { name: 'replay'; id: string };

/**
 * The screens have addresses, so the Back button of the browser works and a refresh stays where you are. No element may
 * have one of these names as its id, because the browser would scroll to it.
 */
export const PLAY = '#play';
export const HISTORY = '#history';

export function replayAddress(id: string): string {
  return `${HISTORY}/${id}`;
}

export function pageAt(address: string): Page {
  const [name, id] = address.split('/');
  if (name !== HISTORY) return { name: 'play' };
  return id ? { name: 'replay', id } : { name: 'history' };
}

function subscribe(listener: () => void): () => void {
  addEventListener('hashchange', listener);
  return () => removeEventListener('hashchange', listener);
}

/** The part of the address that says which screen to show. */
export function useAddress(): string {
  return useSyncExternalStore(subscribe, () => location.hash);
}
