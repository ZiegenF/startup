import { defineConfig } from 'vite';

// During development, send /api calls and the /ws WebSocket to the service running on port 4000
export default defineConfig({
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
      '/ws': {
        target: 'ws://localhost:4000',
        ws: true,
      },
    },
  },
});
