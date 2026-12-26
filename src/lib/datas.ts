/** Datas de calendário circulam como 'aaaa-mm-dd', sempre no dia local da leitora, nunca em UTC. */
export const paraISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const deISO = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}

/** '2026-12-26' → '26/12/2026' */
export const formatarData = (iso: string) => iso.split('-').reverse().join('/')

export const somarDias = (iso: string, dias: number) => {
  const d = deISO(iso)
  d.setDate(d.getDate() + dias)
  return paraISO(d)
}

/** Dias de calendário entre duas datas, sem tropeçar em horário de verão. */
export const diasEntre = (de: string, ate: string) => {
  const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
  return Math.round((utc(ate) - utc(de)) / 86_400_000)
}

/** Domingo a sábado da semana que contém a data. */
export const semanaDe = (iso: string) => {
  const inicio = somarDias(iso, -deISO(iso).getDay())
  return Array.from({ length: 7 }, (_, i) => somarDias(inicio, i))
}

export const porExtenso = (iso: string) =>
  deISO(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

export const saudacao = (hora: number) => (hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite')

export const ANO_DA_META = 2027
/** Dezembro de 2026 é aquecimento: aparece no app, mas não conta na meta de 2027. */
export const ehAquecimento = (iso: string) => iso.startsWith('2026-12')
