import { describe, expect, it } from 'vitest'
import { intentFor } from './costingIntent'

describe('intentFor', () => {
  it('sem intenção anterior gera uma chave nova', () => {
    let count = 0
    const intent = intentFor(null, '', () => `k${(count += 1)}`)
    expect(intent).toEqual({ key: 'k1', body: '' })
    expect(count).toBe(1)
  })

  it('o mesmo corpo reutiliza a chave e não chama o gerador', () => {
    const previous = { key: 'k1', body: '' }
    const intent = intentFor(previous, '', () => {
      throw new Error('não deveria gerar')
    })
    expect(intent).toBe(previous)
  })

  it('corpo diferente gera chave nova', () => {
    const intent = intentFor({ key: 'k1', body: '{"a":1}' }, '{"a":2}', () => 'k2')
    expect(intent).toEqual({ key: 'k2', body: '{"a":2}' })
  })

  it('a fixação do custo padrão usa o corpo vazio', () => {
    const first = intentFor(null, '', () => 'k1')
    expect(intentFor(first, '', () => 'k2').key).toBe('k1')
  })
})
