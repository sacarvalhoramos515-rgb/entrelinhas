import { useEffect, useState } from 'react'
import { DEMO, supabase } from './supabase'

/**
 * As capas ficam numa pasta privada. Cada uma é baixada uma vez e guardada no aparelho:
 * abre na hora, funciona sem internet e pode ser desenhada na imagem da retrospectiva.
 * O caminho nunca é reaproveitado (capa nova = arquivo novo), então o guardado não envelhece.
 */
const COFRE = 'entrelinhas-capas'
const memoria = new Map<string, Promise<string>>()
const cofre = async () => ('caches' in window ? caches.open(COFRE).catch(() => null) : null)

export async function guardarCapa(caminho: string, imagem: Blob) {
  memoria.set(caminho, Promise.resolve(URL.createObjectURL(imagem)))
  await (await cofre())?.put(`/capas/${caminho}`, new Response(imagem)).catch(() => {})
}

async function buscarCapa(caminho: string): Promise<string> {
  const guardada = await (await cofre())?.match(`/capas/${caminho}`)
  if (guardada) return URL.createObjectURL(await guardada.blob())
  if (DEMO) throw new Error('sem capa na demonstração')
  const { data, error } = await supabase.storage.from('capas').download(caminho)
  if (error) throw error
  await (await cofre())?.put(`/capas/${caminho}`, new Response(data)).catch(() => {})
  return URL.createObjectURL(data)
}

export function obterCapa(caminho: string): Promise<string> {
  let p = memoria.get(caminho)
  if (!p) {
    p = buscarCapa(caminho)
    memoria.set(caminho, p)
    p.catch(() => memoria.delete(caminho)) // tenta de novo na próxima vez
  }
  return p
}

export async function esquecerCapas() {
  memoria.clear()
  if ('caches' in window) await caches.delete(COFRE).catch(() => {})
}

export function useCapa(caminho: string | null) {
  const [estado, setEstado] = useState<{ caminho: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!caminho) return
    let vivo = true
    const tentar = () => obterCapa(caminho).then((url) => vivo && setEstado({ caminho, url }), () => vivo && setEstado({ caminho, url: null }))
    void tentar()
    addEventListener('online', tentar)
    return () => {
      vivo = false
      removeEventListener('online', tentar)
    }
  }, [caminho])
  const atual = estado?.caminho === caminho ? estado : null
  return { url: atual?.url ?? null, carregando: !!caminho && !atual }
}

const LARGURA = 720
/** Reduz qualquer foto ou capa para um JPEG leve. */
export async function prepararCapa(arquivo: Blob): Promise<string> {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const escala = Math.min(1, LARGURA / img.naturalWidth, (LARGURA * 2) / img.naturalHeight)
    const tela = document.createElement('canvas')
    tela.width = Math.max(1, Math.round(img.naturalWidth * escala))
    tela.height = Math.max(1, Math.round(img.naturalHeight * escala))
    const ctx = tela.getContext('2d')!
    ctx.fillStyle = '#ffe4ec' // imagens com transparência
    ctx.fillRect(0, 0, tela.width, tela.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, tela.width, tela.height)
    return tela.toDataURL('image/jpeg', 0.86)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Miniatura 2:3 em JPEG, só o conteúdo em base64: é o que o widget do iPhone lê. */
export async function miniatura(caminho: string): Promise<string> {
  const img = new Image()
  img.src = await obterCapa(caminho)
  await img.decode()
  const tela = document.createElement('canvas')
  tela.width = 220
  tela.height = 330
  const escala = Math.max(220 / img.naturalWidth, 330 / img.naturalHeight)
  const [l, a] = [img.naturalWidth * escala, img.naturalHeight * escala]
  const ctx = tela.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, (220 - l) / 2, (330 - a) / 2, l, a)
  return tela.toDataURL('image/jpeg', 0.82).split(',')[1]
}

export function dataUrlParaBlob(dados: string): Blob {
  const [cabecalho, corpo] = dados.split(',')
  return new Blob([Uint8Array.from(atob(corpo), (c) => c.charCodeAt(0))], { type: cabecalho.slice(5).split(';')[0] })
}
