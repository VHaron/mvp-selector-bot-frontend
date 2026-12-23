import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const staging = process.env.VERCEL_ENV === 'preview' &&
  process.env.VERCEL_GIT_COMMIT_REF === 'preview/terminal-globus'
export default defineConfig({
  plugins: [react()],
  define: staging ? {'import.meta.env.VITE_TERMINAL_API': JSON.stringify('/staging')} : {}
})
