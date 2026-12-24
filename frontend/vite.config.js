import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const gatewayProxyTarget =
  process.env.VITE_GATEWAY_PROXY_TARGET || 'http://127.0.0.1:8080'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(dirname, './src'),
    },
  },
  server: {
    host: true,
    allowedHosts: ['perangkat-nirkabell.tail5f2f0b.ts.net'],
    port: 5173,
  },
  preview: {
    host: true,
    allowedHosts: ['perangkat-nirkabell.tail5f2f0b.ts.net'],
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: gatewayProxyTarget,
        changeOrigin: true,
      },
    },
  },
})