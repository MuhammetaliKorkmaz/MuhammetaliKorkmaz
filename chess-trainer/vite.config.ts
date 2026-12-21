import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
  // ÖNEMLİ: Veriler tarayıcıda "adres+port"a bağlı saklanır. Port değişirse oyunlar görünmez olur;
  // bu yüzden geliştirme ve normal kullanım aynı sabit portu kullanır.
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 30000,
  },
});
