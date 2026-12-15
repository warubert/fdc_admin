import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../domain/category'
import {
  CATEGORY_GONE,
  SUCCESS_MESSAGES,
  categoryErrorMessage,
  type CategoryOperation,
} from './categoryMessages'

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const FORBIDDEN = 'Você não tem permissão para esta ação.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const SAVE_UNCERTAIN =
  'Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo.'
const SAVE_INVALID = 'Não foi possível salvar. Verifique o nome e o slug.'
const SLUG_TAKEN = 'Este slug já está em uso por outra categoria.'
const PARENT_GONE = 'A categoria pai escolhida não está mais disponível.'
const CYCLE =
  'Não foi possível salvar. Uma categoria não pode ficar dentro de si mesma nem de uma descendente; verifique também o slug.'

const msg = (operation: CategoryOperation, kind: CatalogErrorKind, parentChanged = false) =>
  categoryErrorMessage(operation, { kind }, { parentChanged })

describe('consulta da lista', () => {
  it.each([
    ['validation', 'Não foi possível carregar as categorias.'],
    ['unavailable', UNAVAILABLE],
    ['network', 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'],
    [
      'unexpected',
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    ],
    ['forbidden', 'Você não tem permissão para ver as categorias desta loja.'],
  ] as const)('%s', (kind, text) => {
    expect(msg('list', kind)).toEqual({ field: 'general', text, uncertain: false })
  })
})

describe('criação', () => {
  it.each([
    ['conflict', 'slug', SLUG_TAKEN, false],
    ['validation', 'general', SAVE_INVALID, false],
    ['not_found', 'parent', PARENT_GONE, false],
    ['forbidden', 'general', FORBIDDEN, false],
    ['unauthorized', 'general', SESSION, false],
    ['unavailable', 'general', UNAVAILABLE, false],
    ['network', 'general', SAVE_UNCERTAIN, true],
    ['unexpected', 'general', SAVE_UNCERTAIN, true],
  ] as const)('%s', (kind, field, text, uncertain) => {
    expect(msg('create', kind)).toEqual({ field, text, uncertain })
  })
})

describe('edição', () => {
  it('validação com pai alterado explica o ciclo', () => {
    expect(msg('update', 'validation', true)).toEqual({
      field: 'general',
      text: CYCLE,
      uncertain: false,
    })
  })

  it('validação sem pai alterado usa a mensagem da criação', () => {
    expect(msg('update', 'validation')).toEqual({
      field: 'general',
      text: SAVE_INVALID,
      uncertain: false,
    })
  })

  it.each([
    ['conflict', 'slug', SLUG_TAKEN, false],
    ['not_found', 'parent', PARENT_GONE, false],
    ['forbidden', 'general', FORBIDDEN, false],
    ['unauthorized', 'general', SESSION, false],
    ['unavailable', 'general', UNAVAILABLE, false],
    ['network', 'general', SAVE_UNCERTAIN, true],
    ['unexpected', 'general', SAVE_UNCERTAIN, true],
  ] as const)('%s', (kind, field, text, uncertain) => {
    expect(msg('update', kind)).toEqual({ field, text, uncertain })
  })
})

describe('exclusão', () => {
  it.each([
    [
      'conflict',
      'Só é possível excluir categorias sem subcategorias e sem produtos associados.',
      false,
    ],
    ['not_found', CATEGORY_GONE, false],
    ['forbidden', FORBIDDEN, false],
    ['unauthorized', SESSION, false],
    ['unavailable', UNAVAILABLE, false],
    ['network', 'Não foi possível confirmar se a categoria foi excluída. Confira a lista.', true],
    [
      'unexpected',
      'Não foi possível confirmar se a categoria foi excluída. Confira a lista.',
      true,
    ],
  ] as const)('%s', (kind, text, uncertain) => {
    expect(msg('delete', kind)).toEqual({ field: 'general', text, uncertain })
  })
})

describe('textos fixos', () => {
  it('categoria indisponível e sucessos', () => {
    expect(CATEGORY_GONE).toBe('Esta categoria não está mais disponível.')
    expect(SUCCESS_MESSAGES).toEqual({
      created: 'Categoria criada.',
      updated: 'Categoria atualizada.',
      deleted: 'Categoria excluída.',
    })
  })
})
