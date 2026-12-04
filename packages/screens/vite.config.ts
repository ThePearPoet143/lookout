import { defineConfig } from 'vite';

// The dev server sends /api requests on to the lookout server (packages/server).
export default defineConfig({
  server: {
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
});
