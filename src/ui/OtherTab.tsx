/** Shown instead of the game while another tab has it. */
export function OpenElsewhere() {
  return (
    <section className="notice sheet elsewhere">
      <h1>Your game is open in another tab</h1>
      <p>Go on there, or bring it back to this tab.</p>
      {/* A tab that loads takes the game over. */}
      <button type="button" className="btn main" onClick={() => location.reload()}>
        Play here
      </button>
    </section>
  );
}

/** Shown while another tab with an old version of the app keeps the stored games from being opened. */
export function OldVersionOpen() {
  return (
    <section className="notice sheet elsewhere">
      <h1>Close the other tab first</h1>
      <p>Another tab still has an old version of the app. Once you close it, your games open here.</p>
    </section>
  );
}
