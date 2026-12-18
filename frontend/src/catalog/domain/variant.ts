// Variante do produto. Sem dependência de React, Next, Redux ou HTTP.

export type VariantStatus = 'active' | 'archived'

export interface VariantOption {
  readonly name: string
  readonly value: string
}

/** Variante como devolvida pela API (data-model.md → Variant). */
export interface Variant {
  readonly id: string
  readonly productId: string
  /** Normalizado pelo servidor (sem espaços nas extremidades, em maiúsculas). */
  readonly sku: string
  /** Pode ser vazio; ordem do servidor. */
  readonly options: readonly VariantOption[]
  readonly status: VariantStatus
}

/** Linha de opção do formulário; `rowId` é só a chave estável da interface. */
export interface OptionRow {
  readonly rowId: string
  readonly name: string
  readonly value: string
}

/** Rascunho do formulário de variante (data-model.md → VariantDraft). */
export interface VariantDraft {
  readonly sku: string
  readonly options: readonly OptionRow[]
}

/** Dados enviados à API: sempre o conjunto completo de opções (FR-014). */
export interface VariantInput {
  readonly sku: string
  readonly options: readonly VariantOption[]
}

export interface OptionRowErrors {
  readonly name?: 'required' | 'duplicate'
  readonly value?: 'required'
}

export interface VariantDraftErrors {
  readonly sku?: 'required'
  /** Só as linhas com erro, por `rowId`. */
  readonly rows: Readonly<Record<string, OptionRowErrors>>
}

const nameKey = (name: string) => name.trim().toLocaleLowerCase('pt-BR')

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
  return draft.sku.trim() === '' ? { sku: 'required', rows } : { rows }
}

export function hasDraftErrors(errors: VariantDraftErrors): boolean {
  return errors.sku !== undefined || Object.keys(errors.rows).length > 0
}

/** Todas as linhas, na ordem do formulário e sem `trim`: o servidor normaliza. */
export function toVariantInput(draft: VariantDraft): VariantInput {
  return {
    sku: draft.sku,
    options: draft.options.map(({ name, value }) => ({ name, value })),
  }
}

/** Uma linha por opção atual; `newRowId` gera a chave de cada linha. */
export function draftFromVariant(variant: Variant, newRowId: () => string): VariantDraft {
  return {
    sku: variant.sku,
    options: variant.options.map(({ name, value }) => ({ rowId: newRowId(), name, value })),
  }
}

export function isVariantDraftDirty(draft: VariantDraft, baseline: VariantDraft): boolean {
  if (draft.sku !== baseline.sku || draft.options.length !== baseline.options.length) return true
  return draft.options.some(
    (option, index) =>
      option.name !== baseline.options[index].name ||
      option.value !== baseline.options[index].value,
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

/** Opções como texto ("Tamanho: M · Cor: Azul"); vazio quando não há opções. */
export function formatVariantOptions(options: readonly VariantOption[]): string {
  return options.map(({ name, value }) => `${name}: ${value}`).join(' · ')
}

const STATUS_LABELS: Record<VariantStatus, string> = { active: 'Ativa', archived: 'Arquivada' }

export function variantStatusLabel(status: VariantStatus): string {
  return STATUS_LABELS[status]
}
