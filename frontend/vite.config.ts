import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backendTarget = process.env.VITE_DEV_API_PROXY_TARGET ?? 'http://127.0.0.1:8000';
const kidsBookBackendTarget = process.env.VITE_DEV_KIDS_BOOK_PROXY_TARGET ?? 'http://127.0.0.1:8001';

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            return undefined;
          }

          if (id.includes('@react-three') || id.includes('three')) {
            return 'vendor-3d';
          }

          if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
            return 'vendor-react';
          }

          if (id.includes('@tanstack')) {
            return 'vendor-query';
          }

          return undefined;
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
      '/static': {
        target: backendTarget,
        changeOrigin: true,
      },
      '/kids-book-api': {
        target: kidsBookBackendTarget,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kids-book-api/, ''),
      },
    },
  },
});
