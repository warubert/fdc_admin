import { describe, expect, it } from 'vitest'
import type { CatalogError, CatalogErrorKind } from '../domain/category'
import { VARIANT_SUCCESS, variantErrorMessage, type VariantOperation } from './variantMessages'

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const NETWORK = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
const FORBIDDEN = 'Você não tem permissão para esta ação.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const SAVE_UNCERTAIN =
  'Não foi possível confirmar se a variante foi salva. Confira antes de tentar de novo.'

const msg = (operation: VariantOperation, kind: CatalogErrorKind) =>
  variantErrorMessage(operation, { kind })
const general = (text: string, uncertain = false) => ({ field: 'general', text, uncertain })

describe('consulta das variantes', () => {
  it.each([
    ['validation', general('Não foi possível carregar os dados.')],
    ['forbidden', general('Você não tem permissão para ver os produtos desta loja.')],
    ['unavailable', general(UNAVAILABLE)],
    ['network', general(NETWORK)],
    ['unexpected', general(NETWORK)],
  ] as const)('%s', (kind, expected) => {
    expect(msg('query', kind)).toEqual(expected)
  })
})

describe('criar e editar variante', () => {
  it.each(['create', 'update'] as const)('%s: conflitos por reason', (operation) => {
    const conflict = (reason?: CatalogError['reason']) =>
      variantErrorMessage(operation, reason ? { kind: 'conflict', reason } : { kind: 'conflict' })
    expect(conflict('duplicate_sku')).toEqual({
      field: 'sku',
      text: 'Este SKU já é usado por outra variante da loja, inclusive arquivada.',
      uncertain: false,
    })
    expect(conflict('duplicate_variant_combination')).toEqual({
      field: 'options',
      text: 'Outra variante deste produto já tem essas opções.',
      uncertain: false,
    })
    expect(conflict('active_variant_needs_price')).toEqual({
      field: 'price',
      text: 'O produto está ativo e não tem preço. Defina o preço desta variante ou o do produto.',
      uncertain: false,
    })
    expect(conflict()).toEqual(
      general('Não foi possível salvar: a variante conflita com outra existente.'),
    )
  })

  it.each(['create', 'update'] as const)('%s: demais erros', (operation) => {
    expect(msg(operation, 'validation')).toEqual(
      general('Não foi possível salvar. Verifique o nome, o SKU, o preço e as opções.'),
    )
    expect(msg(operation, 'forbidden')).toEqual(general(FORBIDDEN))
    expect(msg(operation, 'unauthorized')).toEqual(general(SESSION))
    expect(msg(operation, 'unavailable')).toEqual(general(UNAVAILABLE))
    expect(msg(operation, 'network')).toEqual(general(SAVE_UNCERTAIN, true))
    expect(msg(operation, 'unexpected')).toEqual(general(SAVE_UNCERTAIN, true))
  })

  it('404 distingue criar de editar', () => {
    expect(msg('create', 'not_found')).toEqual(general('Este produto não está disponível.'))
    expect(msg('update', 'not_found')).toEqual(
      general('Esta variante ou o produto não está mais disponível.'),
    )
  })
})

describe('arquivar variante', () => {
  it.each([
    [
      'conflict',
      general('Esta é a única variante ativa de um produto ativo. Arquive o produto antes.'),
    ],
    ['not_found', general('Esta variante não está mais disponível.')],
    ['forbidden', general(FORBIDDEN)],
    ['unauthorized', general(SESSION)],
    ['unavailable', general(UNAVAILABLE)],
    ['network', general('Não foi possível confirmar se a variante foi arquivada. Confira.', true)],
  ] as const)('%s', (kind, expected) => {
    expect(msg('archive', kind)).toEqual(expected)
  })
})

describe('sucesso', () => {
  it('textos da região de status', () => {
    expect(VARIANT_SUCCESS).toEqual({
      created: 'Variante criada.',
      updated: 'Variante atualizada.',
      archived: 'Variante arquivada.',
    })
  })
})
