import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: true,
    port: 5173,
    cors: true,
    proxy: {
      // HTTP API routes
      '/api': {
        target: 'http://127.0.0.1:18080',
        changeOrigin: true,
        secure: false,
      },
      // WebSocket routes — MUST use ws:// target and ws: true
      '/ws': {
        target: 'ws://127.0.0.1:18080',
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});