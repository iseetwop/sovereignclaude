import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Относительная база: собранную игру можно открыть с любого пути статического хостинга.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 120000,
  },
} as any);
