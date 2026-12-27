# Personal Chess Academy

A personal chess app that runs on this PC. The current scope is Play Mode: play against Stockfish at three levels, with an evaluation bar, undo, and a local game history. Nothing is sent to the Internet.

## Start the app

Double-click **Start Chess Academy.cmd**. It opens <http://localhost:4820> in your default browser. Keep the small window open while you play, and close it to stop the app.

## Progress

| #   | Milestone                                      | Status |
| --- | ---------------------------------------------- | ------ |
| 0   | PC setup and engine check                      | Done   |
| 1   | Foundation: the app opens, light and dark look | Done   |
| 2   | Board and rules (P03)                          | Done   |
| 3   | New Game (P01)                                 |        |
| 4   | Stockfish connected (P02)                      |        |
| 5   | Three levels (P02)                             |        |
| 6   | Controls, undo, resume (P04)                   |        |
| 7   | Evaluation bar (P08)                           |        |
| 8   | Game information (P05)                         |        |
| 9   | Result (P06)                                   |        |
| 10  | History, PGN, backup (P07)                     |        |
| 11  | Offline                                        |        |
| 12  | Polish                                         |        |

The approved design is `design/play-mode-mockup.html`.

## Where things are

| Folder             | Contents                                               |
| ------------------ | ------------------------------------------------------ |
| `src/core`         | The game itself: rules, turns, undo. No screen code    |
| `src/engine`       | Stockfish: the opponent and the evaluation bar         |
| `src/storage`      | Saving games on this PC                                |
| `src/ui`           | Screens. All colours are in `src/ui/styles/tokens.css` |
| `tests`            | Automated checks                                       |
| `scripts/start.ts` | What the start file runs                               |

Folders appear with the milestone that needs them.

## For developers

This project uses its own copy of Node in `.tools/node` (26.15.1), because the Node installed on this PC is older and other projects depend on it. In PowerShell, from the project folder:

```powershell
$env:PATH = "$PWD\.tools\node;$env:PATH"
npm run dev            # http://localhost:4821, separate from the real games
npm run check          # types and code style
npm test               # rules, logic and the start file
npm run test:browser   # the app in Opera GX, Chrome and Edge
npm run build          # updates the app that the start file opens
```

To recreate `.tools/node`, download `node-v26.15.1-win-x64.zip` from nodejs.org, check it against `SHASUMS256.txt`, and extract it there. Then run `npm ci`.
