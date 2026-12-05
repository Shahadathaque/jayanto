import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import path from 'node:path'
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    preserveSymlinks: false,
    alias: {
      '@shared': path.resolve(__dirname, '../shared/src'),
    },
  },
  server: {
    proxy: { '/api': process.env.FLATMATE_API_URL || 'http://127.0.0.1:3001' },
    port: 5175,
    strictPort: true,
  },
  preview: { port: 6175, strictPort: true },
})
