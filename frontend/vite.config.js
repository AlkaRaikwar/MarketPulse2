import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React app (5173) proxies API and Socket.IO calls to the backend (5000)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
});
