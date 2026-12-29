import { describe, expect, it } from 'vitest'
import { PUBLISH_SUCCESS, storefrontErrorMessage, UNPUBLISH_SUCCESS } from './storefrontMessages'

const UNAVAILABLE = 'Serviço indisponível. Tente novamente em instantes.'
const GENERIC = 'Não foi possível concluir. Tente novamente.'

describe('mensagens da vitrine', () => {
  it('sucesso', () => {
    expect(PUBLISH_SUCCESS).toBe('Produto publicado na vitrine.')
    expect(UNPUBLISH_SUCCESS).toBe('Produto retirado da vitrine.')
  })

  it.each([
    [
      { kind: 'conflict', reason: 'product_not_publishable' },
      'Só um produto ativo pode ser publicado. O estado foi atualizado.',
    ],
    [
      { kind: 'conflict', reason: 'invalid_transition' },
      'O produto já não estava publicado. O estado foi atualizado.',
    ],
    [{ kind: 'not_found' }, 'Produto não encontrado.'],
    [{ kind: 'forbidden' }, 'Você não tem permissão para esta ação.'],
    [{ kind: 'unavailable' }, UNAVAILABLE],
    [{ kind: 'network' }, UNAVAILABLE],
    [{ kind: 'unexpected' }, GENERIC],
    [{ kind: 'validation' }, GENERIC],
    [{ kind: 'conflict' }, GENERIC],
  ] as const)('%j', (error, text) => {
    expect(storefrontErrorMessage(error)).toBe(text)
  })
})
