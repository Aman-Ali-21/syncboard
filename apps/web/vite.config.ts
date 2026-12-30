import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Page addresses must not start with these: /invite is a page, /invites is the API.
    proxy: Object.fromEntries(
      ['/health', '/auth', '/boards', '/invites'].map((path) => [path, 'http://127.0.0.1:3000']),
    ),
  },
});
