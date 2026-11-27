import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/checkslot': {
        target: 'http://localhost:3200',
        changeOrigin: true
      },
      '/verify-otp': {
        target: 'http://localhost:3200',
        changeOrigin: true
      },
      '/add-appointment': {
        target: 'http://localhost:3200',
        changeOrigin: true
      },
      '/save-chat-query': {
        target: 'http://localhost:3200',
        changeOrigin: true
      },
      '/reschedule': {
        target: 'http://localhost:3200',
        changeOrigin: true
      },
      '/admin': {
        target: 'http://localhost:3200',
        changeOrigin: true
      },
      '/api': {
        target: 'http://localhost:3200',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
