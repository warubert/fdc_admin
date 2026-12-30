import { timeZoneLabel } from '../../storefront/domain/settings'

/** Rótulo sobre o título das telas. */
export const COUPONS_EYEBROW = 'VENDAS'

export const CODE_TAKEN =
  'Já existe um cupom com este código. O código de um cupom arquivado também não pode ser usado de novo.'

export const DISCOUNT_NOTICE =
  'O desconto vale sobre os produtos, não sobre o frete. O frete grátis é conferido depois do desconto: um pedido que só atinge o mínimo antes do cupom paga o frete.'

export const USES_HINT =
  'O número de usos não conta os usos devolvidos por pedido cancelado ou vencido.'

export const SAVE_NOT_FOUND = 'O cupom não foi salvo: ele foi arquivado ou não existe mais.'

export const storeZoneNote = (timeZone: string) => `Fuso da loja: ${timeZoneLabel(timeZone)}.`

export const defaultZoneNote = (timeZone: string) =>
  `Datas no fuso padrão, ${timeZoneLabel(timeZone)}: sem acesso à Vitrine, o painel não consegue ler o fuso da loja.`

export const failedZoneNote = (timeZone: string) =>
  `Não foi possível ler o fuso da loja. Datas no fuso padrão, ${timeZoneLabel(timeZone)}.`
