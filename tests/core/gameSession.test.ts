import { describe, expect, test, vi } from 'vitest';
import { GameSession } from '../../src/core/gameSession.ts';

const setup = { you: 'w', level: 'medium' } as const;

function startedSession(): GameSession {
  const session = new GameSession();
  session.start(setup);
  return session;
}

describe('new game', () => {
  test('there is no game, and nothing to play, until one is started', () => {
    const session = new GameSession();
    session.play({ from: 'e2', to: 'e4' });
    expect(session.getState()).toBeNull();
  });

  test('starts with the chosen colour and level, and no moves', () => {
    const session = new GameSession();
    session.start({ you: 'b', level: 'hard' });
    expect(session.getState()).toMatchObject({ you: 'b', level: 'hard', moves: [], turn: 'w', ending: null });
  });

  test('replaces the game that was running', () => {
    const session = startedSession();
    session.play({ from: 'e2', to: 'e4' });
    const before = session.getState();
    session.start({ you: 'b', level: 'easy' });
    expect(session.getState()).toMatchObject({ you: 'b', level: 'easy', moves: [], turn: 'w' });
    expect(session.getState()?.id).not.toBe(before?.id);
  });
});

describe('a running game', () => {
  test('keeps the moves in the order they were played', () => {
    const session = startedSession();
    session.play({ from: 'e2', to: 'e4' });
    session.play({ from: 'e7', to: 'e5' });
    expect(session.getState()?.moves.map((move) => move.san)).toEqual(['e4', 'e5']);
    expect(session.getState()).toMatchObject({ ...setup, turn: 'w' });
  });

  test('tells the screen when the game changed, and only then', () => {
    const session = new GameSession();
    const screen = vi.fn();
    const stop = session.subscribe(screen);
    session.start(setup);
    expect(screen).toHaveBeenCalledTimes(1);
    session.play({ from: 'e2', to: 'e5' });
    expect(screen).toHaveBeenCalledTimes(1);
    session.play({ from: 'e2', to: 'e4' });
    expect(screen).toHaveBeenCalledTimes(2);
    stop();
    session.play({ from: 'e7', to: 'e5' });
    expect(screen).toHaveBeenCalledTimes(2);
  });

  test('gives the same state until something changes, so the screen is not redrawn for nothing', () => {
    const session = startedSession();
    const before = session.getState();
    session.play({ from: 'e2', to: 'e5' });
    expect(session.getState()).toBe(before);
    session.play({ from: 'e2', to: 'e4' });
    expect(session.getState()).not.toBe(before);
    expect(before?.moves).toEqual([]);
  });
});
