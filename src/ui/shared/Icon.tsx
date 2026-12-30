const DRAWINGS = {
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  moon: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  undo: 'M9 14 4 9l5-5M4 9h10.500a5.500 5.500 0 0 1 0 11H11',
  flag: 'M5.500 21V4M5.500 4.600c4.200-2 7.800 2 13 0v9c-5.200 2-8.800-2-13 0',
  down: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  up: 'M12 16V5M7 9.5l5-5 5 5M5 20h14',
  replay: 'M7 5.500v13l11-6.500z',
  first: 'm18 6-6 6 6 6M7 6v12',
  previous: 'm15 6-6 6 6 6',
  next: 'm9 6 6 6-6 6',
  last: 'm6 6 6 6-6 6M17 6v12',
  board: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  history: 'M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 4v4.500h4.500M12 8v4.400l3 1.900',
  restart: 'M20 12a8 8 0 1 1-2.600-5.900L20 8.500M20 4v4.500h-4.500',
};

/** The parts of a drawing that are filled in. */
const FILLED: Partial<typeof DRAWINGS> = { board: 'M4.500 4.500H12V12H4.500zM12 12h7.500v7.500H12z' };

/** Decorative line icon. The text next to it carries the meaning. */
export function Icon({ name }: { name: keyof typeof DRAWINGS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={DRAWINGS[name]} />
      {FILLED[name] && <path d={FILLED[name]} fill="currentColor" stroke="none" />}
    </svg>
  );
}
