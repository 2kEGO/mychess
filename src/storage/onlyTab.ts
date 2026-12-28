const NEVER = new Promise<never>(() => {});

/**
 * Gives the game to this tab. Only one tab has it at a time, because two would overwrite each other's moves.
 *
 * The tab that you open or refresh takes the game over from any other. One that opens where you cannot see it, like the
 * tabs from last time when the browser starts, only gets the game when no other tab has it. If another one does, the
 * answer is null. Otherwise it says when another tab takes the game over from this one.
 */
export async function takeGame(): Promise<{ lost: Promise<void> } | null> {
  const asked = Promise.withResolvers<Lock | null>();
  const how: LockOptions = document.visibilityState === 'visible' ? { steal: true } : { ifAvailable: true };
  const held = navigator.locks.request('the game', how, (lock) => {
    asked.resolve(lock);
    // Never done, so this tab has the game until it is closed or another tab takes over.
    return lock && NEVER;
  });
  held.catch(asked.reject);
  try {
    const lock = await asked.promise;
    return lock && { lost: held.then(undefined, () => {}) };
  } catch {
    // This browser blocks the data of websites. Then there is no stored game that two tabs could overwrite.
    return { lost: NEVER };
  }
}
