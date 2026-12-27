import { describe, expect, test, vi } from 'vitest';
import { GameSession } from '../../src/core/gameSession.ts';

describe('game session', () => {
  test('keeps the moves in the order they were played', () => {
    const session = new GameSession();
    session.play({ from: 'e2', to: 'e4' });
    session.play({ from: 'e7', to: 'e5' });
    expect(session.getState().moves.map((move) => move.san)).toEqual(['e4', 'e5']);
    expect(session.getState().turn).toBe('w');
  });

  test('tells the screen when the game changed, and only then', () => {
    const session = new GameSession();
    const screen = vi.fn();
    const stop = session.subscribe(screen);
    session.play({ from: 'e2', to: 'e5' });
    expect(screen).toHaveBeenCalledTimes(0);
    session.play({ from: 'e2', to: 'e4' });
    expect(screen).toHaveBeenCalledTimes(1);
    stop();
    session.play({ from: 'e7', to: 'e5' });
    expect(screen).toHaveBeenCalledTimes(1);
  });

  test('gives the same state until something changes, so the screen is not redrawn for nothing', () => {
    const session = new GameSession();
    const before = session.getState();
    session.play({ from: 'e2', to: 'e5' });
    expect(session.getState()).toBe(before);
    session.play({ from: 'e2', to: 'e4' });
    expect(session.getState()).not.toBe(before);
    expect(before.moves).toEqual([]);
  });
});
