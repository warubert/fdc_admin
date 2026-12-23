import { describe, expect, it } from 'vitest'
import { nextProductionIntent } from './productionIntent'

let count = 0
const newKey = () => `chave-${(count += 1)}`

describe('nextProductionIntent', () => {
  it('sem intenção anterior gera uma chave', () => {
    expect(nextProductionIntent(null, { a: '1' }, newKey)).toEqual({
      key: expect.stringMatching(/^chave-/),
      request: { a: '1' },
    })
  })

  it('reutiliza a chave com o mesmo pedido', () => {
    const first = nextProductionIntent(null, { a: '1', b: true, c: 3 }, newKey)
    expect(nextProductionIntent(first, { a: '1', b: true, c: 3 }, newKey)).toBe(first)
  })

  it('gera chave nova com qualquer campo diferente', () => {
    const first = nextProductionIntent(null, { a: '1', b: true }, newKey)
    expect(nextProductionIntent(first, { a: '2', b: true }, newKey).key).not.toBe(first.key)
  })

  it('booleano trocado gera chave nova', () => {
    const first = nextProductionIntent(null, { a: '1', b: true }, newKey)
    expect(nextProductionIntent(first, { a: '1', b: false }, newKey).key).not.toBe(first.key)
  })

  it('campo opcional presente × ausente gera chave nova', () => {
    const first = nextProductionIntent<{ a: string; reason?: string }>(null, { a: '1' }, newKey)
    expect(nextProductionIntent(first, { a: '1', reason: 'x' }, newKey).key).not.toBe(first.key)
    const second = nextProductionIntent<{ a: string; reason?: string }>(
      null,
      { a: '1', reason: 'x' },
      newKey,
    )
    expect(nextProductionIntent(second, { a: '1' }, newKey).key).not.toBe(second.key)
  })
})
