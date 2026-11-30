import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
// 🔒 Nenhuma chave secreta é injetada no JavaScript público.
// Somente variáveis com prefixo VITE_ chegam ao navegador (ex.: VITE_FIREBASE_*).
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
  },
})
