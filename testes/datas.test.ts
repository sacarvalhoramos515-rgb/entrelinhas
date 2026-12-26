import { describe, expect, it } from 'vitest'
import { diasEntre, ehAquecimento, formatarData, paraISO, saudacao, semanaDe, somarDias } from '../src/lib/datas'
import { lerInteiro } from '../src/lib/numeros'
import { ehChaveSecreta } from '../src/lib/chave'

describe('datas', () => {
  it('mostra dd/mm/aaaa', () => expect(formatarData('2026-12-05')).toBe('05/12/2026'))
  it('usa o dia local mesmo perto da meia-noite', () => expect(paraISO(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31'))
  it('vira o ano e respeita bissexto', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29')
    expect(diasEntre('2026-12-26', '2027-01-01')).toBe(6)
  })
  it('a semana vai de domingo a sábado e atravessa o ano', () => {
    expect(semanaDe('2027-01-01')).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  })
  it('só dezembro de 2026 é aquecimento', () => {
    expect(['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01', '2027-12-01'].map(ehAquecimento)).toEqual([false, true, true, false, false])
  })
  it('saúda conforme a hora', () => expect([4, 5, 12, 18].map(saudacao)).toEqual(['Boa noite', 'Bom dia', 'Boa tarde', 'Boa noite']))
})

it('lê números como se escreve no Brasil', () => expect(['8.000', ' 24 ', '', 'abc'].map(lerInteiro)).toEqual([8000, 24, null, null]))

it('reconhece a chave secreta, nova ou antiga', () => {
  const jwt = (role: string) => `x.${btoa(JSON.stringify({ role }))}.y`
  expect(['sb_secret_abc', jwt('service_role')].map(ehChaveSecreta)).toEqual([true, true])
  expect(['sb_publishable_abc', jwt('anon'), ''].map(ehChaveSecreta)).toEqual([false, false, false])
})
