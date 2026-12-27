import type { Colour } from '../../core/types.ts';

interface Opening {
  name: string;
  /** Written as on a scoresheet: White's first move, Black's first move, and so on. */
  lines: string[];
  /** The bot follows these lines only with this colour: they answer something that it does not choose itself. */
  only?: Colour;
}

/**
 * The openings that the bots know. A bot follows a random line that fits the game so far, so it plays an opening with
 * more lines more often. To teach it an opening, add lines here: the tests check that they are legal and balanced.
 */
export const OPENINGS: Opening[] = [
  {
    name: 'Queen’s Gambit Declined',
    lines: [
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6',
      'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O',
      'd4 d5 c4 e6 Nf3 Nf6 Nc3 Be7 Bf4 O-O e3 c5',
      'd4 d5 Nf3 Nf6 c4 e6 Nc3 Be7 Bg5 O-O e3 h6',
      'd4 Nf6 c4 e6 Nc3 d5 Nf3 Be7 Bg5 O-O e3 h6',
    ],
  },
  {
    name: 'Queen’s Gambit Accepted',
    lines: ['d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6'],
  },
  {
    name: 'Slav Defence',
    lines: [
      'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6',
      'd4 d5 c4 c6 Nc3 Nf6 e3 e6 Nf3 Nbd7 Bd3 dxc4',
      'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5',
    ],
  },
  {
    name: 'King’s Indian Defence',
    lines: [
      'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5',
      'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5',
      'd4 Nf6 Nf3 g6 c4 Bg7 Nc3 O-O e4 d6 Be2 e5',
    ],
  },
  {
    name: 'London System',
    lines: [
      'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 c5',
      'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6',
      'd4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 c3 e6 Nbd2 Bd6',
      'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5',
      'd4 Nf6 Bf4 e6 e3 d5 Nf3 c5 c3 Nc6 Nbd2 Bd6',
    ],
  },
  {
    name: 'Italian Game',
    lines: [
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
      'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 c3 a6',
      'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6',
    ],
  },
  {
    name: 'Ruy Lopez',
    lines: [
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5',
      'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O Bd6 d4 exd4',
      'e4 e5 Nf3 Nc6 Bb5 Nf6 d3 Bc5 c3 O-O O-O d6',
    ],
  },
  {
    name: 'Scotch Game',
    lines: ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6'],
  },
  {
    name: 'Caro-Kann Defence',
    lines: [
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6',
      'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 cxd4',
      'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4',
      'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7',
      'e4 c6 Nf3 d5 Nc3 Bg4 h3 Bxf3 Qxf3 e6 d4 Nf6',
    ],
  },
  {
    name: 'Sicilian Defence',
    lines: [
      'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5',
      'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7',
      'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6',
      'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6',
      'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6',
    ],
  },
  {
    name: 'French Defence',
    lines: [
      'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4',
      'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O',
      'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7',
      'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6',
    ],
  },
  {
    name: 'Scandinavian Defence',
    lines: [
      'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5',
      'e4 d5 exd5 Qxd5 Nc3 Qa5 Nf3 Nf6 Bc4 c6 O-O Bf5',
      'e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 c6 Bd3 Bg4',
    ],
  },
  {
    name: 'Answers to other moves of White',
    only: 'b',
    lines: [
      // The English Opening and the Réti Opening.
      'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6',
      'c4 e6 Nc3 d5 d4 Nf6 Nf3 Be7 Bg5 O-O',
      'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O',
      'Nf3 d5 d4 Nf6 c4 e6 Nc3 Be7 Bg5 O-O',
      // White does not follow up with the usual second or third move.
      'e4 e5 Nc3 Nf6 Bc4 Nc6 d3 Bb4',
      'e4 e5 Bc4 Nf6 d3 c6 Nf3 d5 Bb3 Bd6',
      'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6',
      'e4 c5 Bc4 e6 Nf3 d5 exd5 exd5 Bb5+ Nc6',
      'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 Nbd2 Bd6',
      'd4 d5 e3 Nf6 Bd3 c5 c3 Nc6 Nf3 e6',
    ],
  },
  {
    name: 'Answers to other moves of Black',
    only: 'w',
    lines: [
      // Philidor, Petrov, Pirc and the Modern Defence.
      'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7',
      'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6',
      'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O',
      'e4 g6 d4 Bg7 Nc3 d6 Nf3 Nf6 Be2 O-O',
    ],
  },
];

/**
 * The next move of an opening that starts with these moves, or null when the game follows none of them. All moves are
 * written as on a scoresheet.
 */
export function openingMove(played: readonly string[], random: () => number = Math.random): string | null {
  const colour = played.length % 2 === 0 ? 'w' : 'b';
  const next = OPENINGS.filter(({ only }) => !only || only === colour)
    .flatMap(({ lines }) => lines.map((line) => line.split(' ')))
    .filter((line) => played.every((move, i) => move === line[i]))
    .flatMap((line) => line[played.length] ?? []);
  return next[Math.floor(random() * next.length)] ?? null;
}
