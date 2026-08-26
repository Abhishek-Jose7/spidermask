import { defineConfig } from 'vite';

export default defineConfig({
  root: './',
  publicDir: 'public',
  server: {
    port: 5173,
    host: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    }
  },
  build: {
    outDir: 'dist',
    target: 'esnext',
    assetsInlineLimit: 0
  },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision']
  }
});
