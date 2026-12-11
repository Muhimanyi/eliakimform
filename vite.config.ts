import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    host: '127.0.0.1',
    // En développement, l'API PHP tourne à côté : php -S 127.0.0.1:8099 -t . api/index.php
    proxy: {
      '/api': { target: 'http://127.0.0.1:8099', changeOrigin: false },
      '/uploads': { target: 'http://127.0.0.1:8099', changeOrigin: false },
    },
  },
});
