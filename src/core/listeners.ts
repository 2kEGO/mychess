/** Those who want to know when something has changed. */
export class Listeners {
  readonly #all = new Set<() => void>();

  /** Calls the listener after every change, until the returned function is called. */
  add = (listener: () => void): (() => void) => {
    this.#all.add(listener);
    return () => this.#all.delete(listener);
  };

  tell(): void {
    for (const listener of this.#all) listener();
  }
}
