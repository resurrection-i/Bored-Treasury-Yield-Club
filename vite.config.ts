import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    allowedHosts: ['.trycloudflare.com'],
    hmr: process.env.DISABLE_HMR !== 'true',
    proxy: {
      '/api/lifi/earn': {
        target: 'https://earn.li.fi',
        changeOrigin: true,
        rewrite: (requestPath) => requestPath.replace(/^\/api\/lifi\/earn/, '/v1/earn'),
      },
      '/api/lifi': {
        target: 'https://li.quest',
        changeOrigin: true,
        rewrite: (requestPath) => requestPath.replace(/^\/api\/lifi/, '/v1'),
      },
      '/api': {
        target: process.env.VITE_API_BASE_URL || 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
});

