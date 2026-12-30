import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../domain/category'
import {
  PRODUCT_GONE,
  PRODUCT_SUCCESS,
  productErrorMessage,
  type ProductOperation,
} from './productMessages'

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const NETWORK = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
const FORBIDDEN = 'Você não tem permissão para esta ação.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const GONE = 'Este produto não está disponível.'

const msg = (operation: ProductOperation, kind: CatalogErrorKind) =>
  productErrorMessage(operation, { kind })

const general = (text: string, uncertain = false) => ({ field: 'general', text, uncertain })

describe('consultas', () => {
  it.each([
    ['validation', general('Não foi possível carregar os dados.')],
    ['not_found', general(GONE)],
    ['forbidden', general('Você não tem permissão para ver os produtos desta loja.')],
    ['unavailable', general(UNAVAILABLE)],
    ['network', general(NETWORK)],
    ['unexpected', general(NETWORK)],
  ] as const)('%s', (kind, expected) => {
    expect(msg('query', kind)).toEqual(expected)
  })
})

describe('criar e editar produto', () => {
  const UNCERTAIN =
    'Não foi possível confirmar se o produto foi salvo. Confira antes de tentar de novo.'
  it.each([
    [
      'conflict',
      { field: 'slug', text: 'Este slug já está em uso por outro produto.', uncertain: false },
    ],
    [
      'validation',
      general('Não foi possível salvar. Verifique o nome, a descrição, o preço e as medidas.'),
    ],
    ['not_found', general(GONE)],
    ['forbidden', general(FORBIDDEN)],
    ['unauthorized', general(SESSION)],
    ['unavailable', general(UNAVAILABLE)],
    ['network', general(UNCERTAIN, true)],
    ['unexpected', general(UNCERTAIN, true)],
  ] as const)('%s', (kind, expected) => {
    expect(msg('save', kind)).toEqual(expected)
  })
})

describe('preço', () => {
  it('409 active_variant_needs_price ao salvar aponta o campo de preço', () => {
    expect(
      productErrorMessage('save', { kind: 'conflict', reason: 'active_variant_needs_price' }),
    ).toEqual({
      field: 'price',
      text: 'O produto está ativo e tem variante ativa sem preço próprio. Defina o preço do produto ou o da variante.',
      uncertain: false,
    })
  })

  it('422 product_needs_price na ativação pede preço, sem "Adicionar variante"', () => {
    expect(
      productErrorMessage('activate', { kind: 'validation', reason: 'product_needs_price' }),
    ).toEqual(
      general(
        'Para ativar, toda variante ativa precisa de preço. Defina o preço do produto ou o da variante.',
      ),
    )
  })
})

describe('ativar, reativar e arquivar', () => {
  const UNCERTAIN = 'Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo.'

  it('validation na ativação pede variante ativa e oferece "Adicionar variante"', () => {
    expect(msg('activate', 'validation')).toEqual({
      ...general('Para ativar, o produto precisa de ao menos uma variante ativa.'),
      action: 'add_variant',
    })
  })

  it.each(['activate', 'archive'] as const)('%s: demais erros', (operation) => {
    expect(msg(operation, 'not_found')).toEqual(general(GONE))
    expect(msg(operation, 'forbidden')).toEqual(general(FORBIDDEN))
    expect(msg(operation, 'unauthorized')).toEqual(general(SESSION))
    expect(msg(operation, 'unavailable')).toEqual(general(UNAVAILABLE))
    expect(msg(operation, 'network')).toEqual(general(UNCERTAIN, true))
    expect(msg(operation, 'unexpected')).toEqual(general(UNCERTAIN, true))
  })
})

describe('salvar categorias', () => {
  const UNCERTAIN =
    'Não foi possível confirmar se as categorias foram salvas. Confira antes de tentar de novo.'
  it.each([
    ['validation', general('Não foi possível salvar as categorias.')],
    [
      'not_found',
      general(
        'Uma das categorias escolhidas ou o produto não está mais disponível. Nenhuma categoria foi alterada.',
      ),
    ],
    ['forbidden', general(FORBIDDEN)],
    ['unauthorized', general(SESSION)],
    ['unavailable', general(UNAVAILABLE)],
    ['network', general(UNCERTAIN, true)],
    ['unexpected', general(UNCERTAIN, true)],
  ] as const)('%s', (kind, expected) => {
    expect(msg('categories', kind)).toEqual(expected)
  })
})

describe('sucesso', () => {
  it('textos da região de status', () => {
    expect(PRODUCT_GONE).toBe(GONE)
    expect(PRODUCT_SUCCESS).toEqual({
      created: 'Produto criado.',
      updated: 'Produto atualizado.',
      activate: 'Produto ativado.',
      reactivate: 'Produto reativado.',
      archive: 'Produto arquivado.',
      categories: 'Categorias atualizadas.',
    })
  })
})
