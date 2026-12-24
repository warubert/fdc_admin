// Identificação atual da variante nas listas de custo, produção e estoque (ADR-025). São os
// valores do catálogo no momento da consulta, não um retrato da época da linha.

export interface VariantLabel {
  readonly sku: string
  readonly productId: string
  readonly productName: string
}

/** Texto curto da variante: "Produto · SKU". */
export const variantLabelText = (label: VariantLabel) => `${label.productName} · ${label.sku}`
