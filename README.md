# Personal Chess Academy

A personal chess app that runs on this PC. The current scope is Play Mode: play against Stockfish at three levels, with an evaluation bar, undo, and a local game history. Nothing is sent to the Internet.

## Start the app

Double-click **Start Chess Academy.cmd**. It opens <http://localhost:4820> in your default browser. Keep the small window open while you play, and close it to stop the app.

Your game is saved after every move. When you refresh the page, close it or close the browser, the game goes on where it was the next time you open the app. Two things to know:

- Every browser keeps its own game, so always use the same one.
- Only one tab has the game: the one you opened last. The others show a button that brings it back.

## Progress

| #   | Milestone                                      | Status           |
| --- | ---------------------------------------------- | ---------------- |
| 0   | PC setup and engine check                      | Done             |
| 1   | Foundation: the app opens, light and dark look | Done             |
| 2   | Board and rules (P03)                          | Done             |
| 3   | New Game (P01)                                 | Done             |
| 4   | Stockfish connected (P02)                      | Done             |
| 5   | Three levels (P02)                             | Done             |
| 6   | Controls, undo, resume (P04)                   | Done             |
| 7   | Evaluation bar (P08)                           |                  |
| 8   | Game information (P05)                         |                  |
| 9   | Result (P06)                                   |                  |
| 10  | History, PGN, backup (P07)                     |                  |
| 11  | Offline                                        |                  |
| 12  | Polish                                         |                  |

The approved design is `design/play-mode-mockup.html`.

## Where things are

| Folder             | Contents                                               |
| ------------------ | ------------------------------------------------------ |
| `src/core`         | The game itself: rules, turns, undo. No screen code    |
| `src/engine`       | Stockfish: the opponent and the evaluation bar         |
| `src/storage`      | Saving games on this PC                                |
| `src/ui`           | Screens. All colours are in `src/ui/styles/tokens.css` |
| `public/engine`    | Stockfish itself, exactly as it was published          |
| `tests`            | Automated checks                                       |
| `scripts/start.ts` | What the start file runs                               |

Folders appear with the milestone that needs them.

## The bot

The levels are made for a player rated 1000 to 1200 in rapid games on Chess.com. The ratings below are estimates on that scale.

| Level  | Rating      | Looks ahead  | Mistakes                                                               | Openings       |
| ------ | ----------- | ------------ | ---------------------------------------------------------------------- | -------------- |
| Easy   | 950 to 1000 | 3 half-moves | Often plays a weaker move, and makes 3 real mistakes in 100 on purpose | At random      |
| Medium | 1500        | 5 half-moves | None on purpose. Uses most of your mistakes                            | Known openings |
| Hard   | 2500        | 8 half-moves | About as few as a grandmaster                                          | Known openings |

How each level plays is set by a few numbers in `src/engine/opponent/profiles.ts`. The openings are in `src/engine/opponent/openings.ts`, written as on a scoresheet, so it is easy to add one. After a change, measure the levels again (see below).

The app uses the lite, single-threaded build of Stockfish 19, from version 19.0.2 of the npm package `stockfish`. Stockfish is free software under the GPL version 3. The licence is in `public/engine/LICENSE.txt`, and the source code is at <https://github.com/nmrugg/stockfish.js>.

## Taking back moves

You can take back as many moves as you like, at every level. The limit for each level is a number in `src/core/undoPolicy.ts`. The moves you take back are stored with the game, for the later Review Mode.

## For developers

This project uses its own copy of Node in `.tools/node` (26.15.1), because the Node installed on this PC is older and other projects depend on it. In PowerShell, from the project folder:

```powershell
$env:PATH = "$PWD\.tools\node;$env:PATH"
npm run dev            # http://localhost:4821, separate from the real games
npm run check          # types and code style
npm test               # rules, bots and the start file
npm run test:browser   # the app in Opera GX, Chrome and Edge
npm run build          # updates the app that the start file opens

# How strong are the levels? Each of these takes a minute or two.
# A simulated person, about as strong as you, plays 30 games against every level.
node tests/bot-matches/play.ts 30 person:easy person:medium person:hard
# The bots play each other.
node tests/bot-matches/play.ts 40 medium:easy hard:medium
# What the moves of a level cost, compared with real people, and how often it uses a big mistake.
node tests/bot-matches/accuracy.ts hard
```

To recreate `.tools/node`, download `node-v26.15.1-win-x64.zip` from nodejs.org, check it against `SHASUMS256.txt`, and extract it there. Then run `npm ci`.
