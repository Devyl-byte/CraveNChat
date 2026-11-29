import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  if (command === 'build' && env.VITE_SITE_MODE === 'live') {
    const value = env.VITE_API_BASE_URL
    const url = URL.canParse(value) ? new URL(value) : null
    if (!url || url.protocol !== 'https:' || url.username || url.password ||
        ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
        !/^\/api\/?$/.test(url.pathname) || url.search || url.hash) {
      throw new Error('Set VITE_API_BASE_URL to the public HTTPS backend URL ending in /api before building the live site.')
    }
  }
  return { plugins: [tailwindcss(), react()] }
})
