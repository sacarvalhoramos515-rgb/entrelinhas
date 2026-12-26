import '@fontsource/rosarivo/latin-400.css'
import '@fontsource-variable/figtree/wght.css'
import './estilos.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { App, Protecao } from './App'
import { ProvedorAvisos } from './componentes/Avisos'
import { cliente, opcoesPersistencia, retomarEnvios } from './dados/consultas'
import { apagarLocais } from './lib/armazenamento'
import { registrarServico } from './lib/instalar'
import { ProvedorSessao } from './lib/sessao'
import { DEMO } from './lib/supabase'

const Dados = ({ children }: { children: ReactNode }) =>
  DEMO ? (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  ) : (
    <PersistQueryClientProvider client={cliente} persistOptions={opcoesPersistencia} onSuccess={retomarEnvios}>
      {children}
    </PersistQueryClientProvider>
  )
apagarLocais('cache') // o cache mudou para o IndexedDB na etapa 2
if (!DEMO) registrarServico()
const Rotas = DEMO ? MemoryRouter : BrowserRouter

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Protecao>
      <Dados>
        <ProvedorSessao>
          <ProvedorAvisos>
            <Rotas><App /></Rotas>
          </ProvedorAvisos>
        </ProvedorSessao>
      </Dados>
    </Protecao>
  </StrictMode>,
)
