import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Two addresses on purpose: browsers keep separate data for each, so trying things out never touches real games.
  preview: { port: 4820, strictPort: true },
  server: { port: 4821, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
});
