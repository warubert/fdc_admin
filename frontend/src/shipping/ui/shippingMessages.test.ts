import { describe, expect, it } from 'vitest'
import {
  dayErrorMessage,
  methodNameErrorMessage,
  moneyErrorMessage,
  postalCodeErrorMessage,
  rangeErrorMessage,
  regionNameErrorMessage,
  SHIPPING_SAVED,
  shippingErrorMessage,
  transitLabel,
} from './shippingMessages'

describe('mensagens de validação', () => {
  it('nomes', () => {
    expect(regionNameErrorMessage('required')).toBe('Informe o nome.')
    expect(regionNameErrorMessage('too_long')).toBe('Use até 80 caracteres.')
    expect(regionNameErrorMessage('duplicate')).toBe('Já existe uma região com esse nome.')
    expect(methodNameErrorMessage('too_long')).toBe('Use até 60 caracteres.')
    expect(methodNameErrorMessage('duplicate')).toBe(
      'Já existe uma modalidade com esse nome nesta região.',
    )
  })

  it('CEP e faixa', () => {
    expect(postalCodeErrorMessage('required', 'o CEP inicial')).toBe('Informe o CEP inicial.')
    expect(postalCodeErrorMessage('invalid', 'o CEP final')).toBe('Use um CEP com 8 dígitos.')
    expect(rangeErrorMessage('inverted')).toBe('O CEP inicial deve ser menor ou igual ao final.')
    expect(rangeErrorMessage('overlap', ['Interior'])).toBe(
      'A faixa se sobrepõe à da região Interior.',
    )
    expect(rangeErrorMessage('overlap', ['A', 'B', 'C'])).toBe(
      'A faixa se sobrepõe à da região A, B e C.',
    )
  })

  it('dias', () => {
    expect(dayErrorMessage('required', 'os dias de preparo', 30)).toBe(
      'Informe os dias de preparo.',
    )
    expect(dayErrorMessage('not_integer', 'o prazo mínimo', 60)).toBe('Use um número inteiro.')
    expect(dayErrorMessage('out_of_range', 'o prazo máximo', 60)).toBe('Use um valor de 0 a 60.')
    expect(dayErrorMessage('out_of_range', 'os dias de preparo', 30)).toBe(
      'Use um valor de 0 a 30.',
    )
  })

  it.each([
    ['required', 'Informe a tarifa.'],
    ['too_many_decimals', 'Use até duas casas decimais.'],
    ['too_large', 'Use um valor até R$ 9.999.999,99.'],
    ['negative', 'Use um valor válido em reais.'],
    ['invalid', 'Use um valor válido em reais.'],
  ] as const)('dinheiro %s', (error, text) => {
    expect(moneyErrorMessage(error, 'a tarifa')).toBe(text)
  })
})

describe('mensagens do servidor', () => {
  it.each([
    [
      { kind: 'validation', reason: 'shipping_regions_overlap' },
      'Há faixas de CEP sobrepostas. Confira as regiões e tente de novo.',
    ],
    [
      { kind: 'validation' },
      'O servidor recusou a configuração. Confira os valores e tente de novo.',
    ],
    [
      { kind: 'validation', reason: 'payload_too_large' },
      'A configuração é grande demais para ser salva.',
    ],
    [{ kind: 'forbidden' }, 'Você não tem permissão para esta ação.'],
    [{ kind: 'unavailable' }, 'Serviço indisponível. Tente novamente em instantes.'],
    [{ kind: 'network' }, 'Serviço indisponível. Tente novamente em instantes.'],
    [{ kind: 'unexpected' }, 'Não foi possível concluir. Tente novamente.'],
  ] as const)('%j', (error, text) => {
    expect(shippingErrorMessage(error)).toBe(text)
  })

  it('sucesso e prazo', () => {
    expect(SHIPPING_SAVED).toBe('Frete salvo.')
    expect(transitLabel(2, 4)).toBe('2 a 4 dias')
    expect(transitLabel(3, 3)).toBe('3 dias')
    expect(transitLabel(1, 1)).toBe('1 dia')
  })
})
