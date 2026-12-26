import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig, loadEnv } from 'vite'
import { ehChaveSecreta } from './src/lib/chave.ts'

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  if (ehChaveSecreta(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_PUBLISHABLE_KEY ?? '')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY está com a chave SECRETA. Use a que começa com sb_publishable_.')
  }
  return {
    // "demo" gera uma página única, com dados de mentira e sem Supabase.
    plugins: [react(), tailwindcss(), ...(demo ? [viteSingleFile()] : [])],
    build: demo ? { outDir: 'dist-demo', assetsInlineLimit: 1e8 } : {},
  }
})
