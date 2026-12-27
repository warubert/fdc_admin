import { describe, expect, it } from 'vitest'
import type { CatalogError } from '../../catalog/domain/category'
import {
  materialErrorMessage,
  MATERIAL_SUCCESS,
  UNIT_COST_EMPTY,
  UNIT_COST_REPLACED_HINT,
  unitCostFieldMessage,
} from './materialMessages'

const error = (kind: CatalogError['kind']): CatalogError => ({ kind })

describe('categorias', () => {
  it('salvar', () => {
    expect(materialErrorMessage('category_save', error('conflict'))).toEqual({
      field: 'name',
      text: 'Já existe uma categoria de material com esse nome.',
      uncertain: false,
    })
    expect(materialErrorMessage('category_save', error('not_found')).text).toBe(
      'Esta categoria não está mais disponível.',
    )
    expect(materialErrorMessage('category_save', error('validation')).text).toBe(
      'Não foi possível salvar. Verifique o nome.',
    )
    expect(materialErrorMessage('category_save', error('network'))).toMatchObject({
      text: 'Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo.',
      uncertain: true,
    })
  })

  it('excluir', () => {
    expect(materialErrorMessage('category_delete', error('conflict')).text).toBe(
      'Só é possível excluir categorias sem materiais.',
    )
    expect(materialErrorMessage('category_delete', error('not_found')).text).toBe(
      'Esta categoria não está mais disponível.',
    )
    expect(materialErrorMessage('category_delete', error('unexpected')).uncertain).toBe(true)
  })
})

describe('materiais', () => {
  it('salvar', () => {
    expect(materialErrorMessage('material_save', error('not_found'))).toEqual({
      field: 'category',
      text: 'A categoria escolhida não está mais disponível.',
      uncertain: false,
    })
    expect(materialErrorMessage('material_save', error('validation')).text).toBe(
      'Não foi possível salvar. Verifique os dados.',
    )
    expect(materialErrorMessage('material_save', error('network'))).toMatchObject({
      text: 'Não foi possível confirmar se o material foi salvo. Confira antes de tentar de novo.',
      uncertain: true,
    })
  })

  it('estado', () => {
    expect(materialErrorMessage('status', error('not_found')).text).toBe(
      'Este material não está disponível.',
    )
    expect(materialErrorMessage('status', error('network'))).toMatchObject({
      text: 'Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo.',
      uncertain: true,
    })
  })

  it('consultas', () => {
    expect(materialErrorMessage('query', error('forbidden')).text).toBe(
      'Você não tem permissão para ver os materiais desta loja.',
    )
    expect(materialErrorMessage('query', error('unavailable')).text).toBe(
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
    )
    expect(materialErrorMessage('query', error('network')).text).toBe(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    )
    expect(materialErrorMessage('query', error('validation')).text).toBe(
      'Não foi possível carregar os dados.',
    )
    expect(materialErrorMessage('material_query', error('not_found')).text).toBe(
      'Este material não está disponível.',
    )
    expect(materialErrorMessage('material_query', error('forbidden')).text).toBe(
      'Este material não está disponível.',
    )
  })
})

describe('conversões', () => {
  it('habilitar', () => {
    expect(materialErrorMessage('enable', error('conflict')).text).toBe(
      'Esta unidade já está habilitada para o material.',
    )
    expect(materialErrorMessage('enable', error('validation')).text).toBe(
      'Esta unidade não é compatível com a unidade-base do material.',
    )
    expect(materialErrorMessage('enable', error('network')).uncertain).toBe(true)
  })

  it('remover', () => {
    expect(materialErrorMessage('remove', error('conflict')).text).toBe(
      'Esta unidade não pode ser removida: ela é a unidade-base ou já foi usada em movimentos de estoque ou em fichas técnicas.',
    )
    expect(materialErrorMessage('remove', error('network'))).toMatchObject({
      text: 'Não foi possível confirmar se a unidade foi removida. Confira antes de tentar de novo.',
      uncertain: true,
    })
  })
})

describe('custo unitário', () => {
  it('erros do servidor', () => {
    expect(materialErrorMessage('unit_cost', error('validation')).text).toBe(
      'O servidor recusou o custo. Use um valor igual ou maior que zero, com até seis casas decimais.',
    )
    expect(materialErrorMessage('unit_cost', error('not_found')).text).toBe(
      'Este material não está disponível.',
    )
    expect(materialErrorMessage('unit_cost', error('network'))).toMatchObject({
      text: 'Não foi possível confirmar se o custo foi salvo. Confira antes de tentar de novo.',
      uncertain: true,
    })
  })

  it.each([
    ['invalid', 'Valor inválido. Ex.: 12,50 ou 0,125.'],
    ['negative', 'O custo não pode ser negativo.'],
    ['too_many_decimals', 'Use no máximo seis casas decimais.'],
    ['too_large', 'Valor acima do permitido (até 12 dígitos antes da vírgula).'],
    ['ambiguous_dot', 'Use vírgula para separar as casas decimais.'],
  ] as const)('campo: %s', (code, text) => {
    expect(unitCostFieldMessage(code)).toBe(text)
  })

  it('textos fixos', () => {
    expect(UNIT_COST_EMPTY).toBe('Sem custo')
    expect(UNIT_COST_REPLACED_HINT).toBe(
      'O próximo recebimento de compra deste material substitui o valor informado aqui.',
    )
    expect(MATERIAL_SUCCESS.unitCostSaved).toBe('Custo unitário atualizado.')
    expect(MATERIAL_SUCCESS.unitCostCleared).toBe('Custo unitário removido.')
  })
})

describe('comuns', () => {
  it.each([
    ['category_save', 'forbidden', 'Você não tem permissão para esta ação.'],
    ['material_save', 'unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
    [
      'status',
      'unavailable',
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
    ],
    ['remove', 'forbidden', 'Você não tem permissão para esta ação.'],
  ] as const)('%s %s', (operation, kind, text) => {
    expect(materialErrorMessage(operation, error(kind))).toMatchObject({ text, uncertain: false })
  })
})
