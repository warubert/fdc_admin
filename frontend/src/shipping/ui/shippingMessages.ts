// Textos do frete: validação local, recusas do servidor e prazo (contracts/ui-routes.md).
import type { PriceInputError } from '../../catalog/domain/price'
import {
  MAX_METHOD_NAME,
  MAX_METHODS_PER_REGION,
  MAX_REGION_NAME,
  MAX_REGIONS,
  type NumberError,
  type PostalCodeError,
  type ShippingError,
  type TextError,
} from '../domain/shippingSettings'

export const SHIPPING_SAVED = 'Frete salvo.'
export const NO_REGIONS = 'Nenhuma região configurada. A loja pública não entrega em nenhum CEP.'
/** Com o SuperFrete em uso, a loja entrega mesmo sem regiões; a tabela é só a reserva. */
export const NO_REGIONS_WITH_CARRIER =
  'Nenhuma região configurada. Quando o SuperFrete não puder cotar, a loja não entrega.'
export const FIX_FIELDS = 'Corrija os campos destacados.'
export const TOO_MANY_REGIONS = `Use no máximo ${MAX_REGIONS} regiões.`
export const TOO_MANY_METHODS = `Use no máximo ${MAX_METHODS_PER_REGION} modalidades.`

const required = (field: string) => `Informe ${field}.`

export function regionNameErrorMessage(error: TextError): string {
  if (error === 'required') return required('o nome')
  if (error === 'too_long') return `Use até ${MAX_REGION_NAME} caracteres.`
  return 'Já existe uma região com esse nome.'
}

export function methodNameErrorMessage(error: TextError): string {
  if (error === 'required') return required('o nome')
  if (error === 'too_long') return `Use até ${MAX_METHOD_NAME} caracteres.`
  return 'Já existe uma modalidade com esse nome nesta região.'
}

export function postalCodeErrorMessage(error: PostalCodeError, field: string): string {
  return error === 'required' ? required(field) : 'Use um CEP com 8 dígitos.'
}

const names = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' })

export function rangeErrorMessage(
  error: 'inverted' | 'overlap',
  withRegions: readonly string[] = [],
): string {
  return error === 'inverted'
    ? 'O CEP inicial deve ser menor ou igual ao final.'
    : `A faixa se sobrepõe à da região ${names.format(withRegions)}.`
}

export const TRANSIT_INVERTED = 'O prazo mínimo deve ser menor ou igual ao máximo.'

export function dayErrorMessage(error: NumberError, field: string, max: number): string {
  if (error === 'required') return required(field)
  return error === 'not_integer' ? 'Use um número inteiro.' : `Use um valor de 0 a ${max}.`
}

export function moneyErrorMessage(error: PriceInputError, field: string): string {
  if (error === 'required') return required(field)
  if (error === 'too_many_decimals') return 'Use até duas casas decimais.'
  if (error === 'too_large') return 'Use um valor até R$ 9.999.999,99.'
  return 'Use um valor válido em reais.'
}

const UNAVAILABLE = 'Serviço indisponível. Tente novamente em instantes.'

export function shippingErrorMessage(error: ShippingError): string {
  if (error.reason === 'shipping_regions_overlap')
    return 'Há faixas de CEP sobrepostas. Confira as regiões e tente de novo.'
  if (error.reason === 'payload_too_large') return 'A configuração é grande demais para ser salva.'
  switch (error.kind) {
    case 'validation':
      return 'O servidor recusou a configuração. Confira os valores e tente de novo.'
    case 'forbidden':
      return 'Você não tem permissão para esta ação.'
    case 'unavailable':
    case 'network':
      return UNAVAILABLE
    default:
      return 'Não foi possível concluir. Tente novamente.'
  }
}

/** `2, 4` → `"2 a 4 dias"`; prazos iguais → `"3 dias"`. */
export function transitLabel(min: number, max: number): string {
  if (min !== max) return `${min} a ${max} dias`
  return `${min} ${min === 1 ? 'dia' : 'dias'}`
}
