// Preço do catálogo (produto e variante). Sem dependência de React, Next, Redux ou HTTP.

/**
 * Texto decimal no formato do contrato (`^[0-9]+(\.[0-9]{1,2})?$`): não negativo, até duas casas.
 * Nunca é convertido para número.
 */
export type Amount = string

/** Motivos de recusa do texto digitado num campo de preço. */
export type PriceInputError =
  'required' | 'negative' | 'invalid' | 'too_many_decimals' | 'too_large'
