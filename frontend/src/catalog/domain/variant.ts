// Variante do produto. Sem dependência de React, Next, Redux ou HTTP.
import { toPriceInputValue } from './money'
import type { Amount, PriceInputError } from './price'
import { parseOptionalPrice } from './product'

export type VariantStatus = 'active' | 'archived'

export interface VariantOption {
  readonly name: string
  readonly value: string
  /** Tom da cor (`#rrggbb`, ADR-040). Lido: ausente é sem tom. Enviado: ausente mantém, `null` apaga. */
  readonly color?: string | null
}

/** Variante como devolvida pela API (data-model.md → Variant). */
export interface Variant {
  readonly id: string
  readonly productId: string
  readonly name: string
  /** Normalizado pelo servidor (sem espaços nas extremidades, em maiúsculas). */
  readonly sku: string
  /** Pode ser vazio; ordem do servidor. */
  readonly options: readonly VariantOption[]
  readonly status: VariantStatus
  /** Preço próprio; `null` usa o do produto. Só para o formulário de exceção. */
  readonly price: Amount | null
  /** Preço de venda calculado pelo servidor: o próprio ou o do produto; `null` sem nenhum. */
  readonly effectivePrice: Amount | null
  /** Saldo atual no estoque (inteiro, 0 sem movimentos). */
  readonly stockQuantity: number
}

/** Limite do nome depois de aparado (contrato do catálogo). */
export const VARIANT_NAME_MAX_LENGTH = 200

/** Linha de opção do formulário; `rowId` é só a chave estável da interface. */
export interface OptionRow {
  readonly rowId: string
  readonly name: string
  readonly value: string
  /** Só quando a pessoa mexeu no tom; `null` é "sem tom". */
  readonly color?: string | null
}

/** Rascunho do formulário de variante (data-model.md → VariantDraft). */
export interface VariantDraft {
  readonly name: string
  readonly sku: string
  readonly options: readonly OptionRow[]
  /** Preço próprio como digitado (formato brasileiro); em branco usa o do produto. */
  readonly price: string
}

/** Dados enviados à API: sempre o conjunto completo de opções (FR-014). */
export interface VariantInput {
  readonly name: string
  readonly sku: string
  readonly options: readonly VariantOption[]
  /** `null` faz a variante usar o preço do produto. */
  readonly price: Amount | null
}

export interface OptionRowErrors {
  readonly name?: 'required' | 'duplicate'
  readonly value?: 'required'
}

export interface VariantDraftErrors {
  readonly name?: 'required' | 'too_long'
  readonly sku?: 'required'
  readonly price?: Exclude<PriceInputError, 'required'>
  /** Só as linhas com erro, por `rowId`. */
  readonly rows: Readonly<Record<string, OptionRowErrors>>
}

const nameKey = (name: string) => name.trim().toLocaleLowerCase('pt-BR')

/** Opção que recebe tom: "Cor", "Cores" ou "Cor de alguma coisa". */
export function isColorOption(name: string): boolean {
  return /^cor(es)?(\s|$)/.test(nameKey(name))
}

const toneKey = (name: string, value: string) => JSON.stringify([nameKey(name), nameKey(value)])

/** Tons já usados nas variantes: o tom é do par nome + valor em todo o produto. */
export function optionColors(variants: readonly Variant[]): ReadonlyMap<string, string> {
  const tones = new Map<string, string>()
  for (const { options } of variants)
    for (const { name, value, color } of options) if (color) tones.set(toneKey(name, value), color)
  return tones
}

/** Tom mostrado na linha: o escolhido nela ou, sem mexer, o que o produto já tem. */
export function toneOf(row: OptionRow, known: ReadonlyMap<string, string>): string | null {
  if (row.color !== undefined) return row.color
  return known.get(toneKey(row.name, row.value)) ?? null
}

export function validateVariantDraft(draft: VariantDraft): VariantDraftErrors {
  const counts = new Map<string, number>()
  for (const option of draft.options) {
    const key = nameKey(option.name)
    if (key !== '') counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const rows: Record<string, OptionRowErrors> = {}
  for (const option of draft.options) {
    const key = nameKey(option.name)
    const name =
      key === '' ? ('required' as const) : (counts.get(key) ?? 0) > 1 ? 'duplicate' : undefined
    const value = option.value.trim() === '' ? ('required' as const) : undefined
    if (name || value) rows[option.rowId] = { ...(name && { name }), ...(value && { value }) }
  }
  const name = draft.name.trim()
  const price = parseOptionalPrice(draft.price)
  return {
    ...(name === ''
      ? { name: 'required' as const }
      : name.length > VARIANT_NAME_MAX_LENGTH && { name: 'too_long' as const }),
    ...(draft.sku.trim() === '' && { sku: 'required' as const }),
    ...(!price.ok && { price: price.error }),
    rows,
  }
}

export function hasDraftErrors(errors: VariantDraftErrors): boolean {
  return (
    errors.name !== undefined ||
    errors.sku !== undefined ||
    errors.price !== undefined ||
    Object.keys(errors.rows).length > 0
  )
}

/** Todas as linhas, na ordem do formulário e sem `trim`: o servidor normaliza. */
export function toVariantInput(draft: VariantDraft): VariantInput {
  const price = parseOptionalPrice(draft.price)
  return {
    name: draft.name,
    sku: draft.sku,
    options: draft.options.map(({ name, value, color }) => ({
      name,
      value,
      ...(color !== undefined && isColorOption(name) && { color }),
    })),
    price: price.ok ? price.amount : null,
  }
}

/** Uma linha por opção atual; `newRowId` gera a chave de cada linha. */
export function draftFromVariant(variant: Variant, newRowId: () => string): VariantDraft {
  return {
    name: variant.name,
    sku: variant.sku,
    options: variant.options.map(({ name, value }) => ({ rowId: newRowId(), name, value })),
    price: variant.price === null ? '' : toPriceInputValue(variant.price),
  }
}

export function isVariantDraftDirty(draft: VariantDraft, baseline: VariantDraft): boolean {
  if (
    draft.name !== baseline.name ||
    draft.sku !== baseline.sku ||
    draft.price !== baseline.price ||
    draft.options.length !== baseline.options.length
  )
    return true
  return draft.options.some(
    (option, index) =>
      option.name !== baseline.options[index].name ||
      option.value !== baseline.options[index].value ||
      option.color !== baseline.options[index].color,
  )
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })

/** Nomes de opção já usados (primeira grafia de cada um), para sugerir no formulário. */
export function optionNameSuggestions(variants: readonly Variant[]): string[] {
  const names = new Map<string, string>()
  for (const variant of variants) {
    for (const option of variant.options) {
      const key = nameKey(option.name)
      if (key !== '' && !names.has(key)) names.set(key, option.name)
    }
  }
  return [...names.values()].sort(collator.compare)
}

/** Variantes arquivadas mostram o estado sem ações (Assumption da spec). */
export function canEditVariant(variant: Variant): boolean {
  return variant.status === 'active'
}

export function canArchiveVariant(variant: Variant): boolean {
  return variant.status === 'active'
}

/** Origem do preço de venda: próprio da variante, herdado do produto ou inexistente. */
export type PriceSource = 'own' | 'product' | 'none'

export function priceSource(variant: Pick<Variant, 'price' | 'effectivePrice'>): PriceSource {
  if (variant.effectivePrice === null) return 'none'
  return variant.price === null ? 'product' : 'own'
}

/** Opções como texto ("Tamanho: M · Cor: Azul"); vazio quando não há opções. */
export function formatVariantOptions(options: readonly VariantOption[]): string {
  return options.map(({ name, value }) => `${name}: ${value}`).join(' · ')
}

const STATUS_LABELS: Record<VariantStatus, string> = { active: 'Ativa', archived: 'Arquivada' }

export function variantStatusLabel(status: VariantStatus): string {
  return STATUS_LABELS[status]
}
