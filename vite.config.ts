import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build dell'interfaccia: produce file statici in dist/, pubblicati da Cloudflare Workers.
export default defineConfig({
  plugins: [react()],
  build: {
    // Il pacchetto principale (React, router, client Supabase) supera di poco i 500 kB, circa 150 kB compressi:
    // accettabile per un'app interna. La soglia segnala comunque una crescita anomala.
    chunkSizeWarningLimit: 600,
  },
})
