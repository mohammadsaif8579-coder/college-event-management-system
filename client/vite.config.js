import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Matches the deployed backend's default allowed CORS origin (http://localhost:3000)
    port: 3000,
    open: false,
  },
});
