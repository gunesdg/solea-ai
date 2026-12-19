import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Derlenen arayüz Flask'ın sunduğu SourceCode/static/app klasörüne yazılır.
// Geliştirme sırasında (npm run dev) /api istekleri Flask'a (5000) yönlendirilir.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  build: { outDir: '../SourceCode/static/app', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  server: { proxy: { '/api': 'http://127.0.0.1:5000' } },
});
