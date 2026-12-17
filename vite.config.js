import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  server: {
    proxy: {
      '^/\\.netlify/functions/chat$': {
        target: 'http://127.0.0.1:8888',
        changeOrigin: true,
        proxyTimeout: 24000,
      },
    },
  },
  devtools: false,
})
