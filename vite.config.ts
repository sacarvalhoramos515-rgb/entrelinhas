import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig, loadEnv } from 'vite'
import { ehChaveSecreta } from './src/lib/chave.ts'

// O app inteiro fica guardado no aparelho e abre sem internet. Os dados ficam no IndexedDB (src/dados/consultas.ts).
const pwa = VitePWA({
  injectRegister: false, // registrado em src/lib/instalar.ts
  manifest: {
    id: '/', name: 'Entrelinhas', short_name: 'Entrelinhas', description: 'Meu diário de leitura', lang: 'pt-BR', start_url: '/', scope: '/', display: 'standalone',
    background_color: '#FFF5F8', theme_color: '#FFF5F8', categories: ['books', 'lifestyle'],
    icons: [
      { src: '/icone-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icone-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icone-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Estante', url: '/estante' }, { name: 'Comentários', url: '/comentarios' }],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
    navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//],
    // A versão nova entra quando o app é aberto de novo, sem recarregar a tela no meio de um texto.
    skipWaiting: true, clientsClaim: true, cleanupOutdatedCaches: true,
  },
})

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  if (ehChaveSecreta(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_PUBLISHABLE_KEY ?? '')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY está com a chave SECRETA. Use a que começa com sb_publishable_.')
  }
  return {
    // "demo" gera uma página única, com dados de mentira e sem Supabase.
    plugins: [react(), tailwindcss(), ...(demo ? [viteSingleFile()] : [pwa])],
    build: demo ? { outDir: 'dist-demo', assetsInlineLimit: 1e8 } : {},
  }
})
