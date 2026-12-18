// Associação produto–categoria. Sem dependência de React, Next, Redux ou HTTP.
import type { Category } from './category'
import { normalizeSearchText } from './categoryHierarchy'

/** Categoria oferecida no diálogo de associação. */
export interface CategoryChoice {
  readonly id: string
  readonly name: string
}

/** Seleção inicial: as categorias associadas lidas do servidor. */
export function selectionFrom(associated: readonly Category[]): ReadonlySet<string> {
  return new Set(associated.map((category) => category.id))
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })

/**
 * Opções: o índice (até 1.000) mais as associadas que ficaram fora dele, para que nenhuma
 * associação seja removida por omissão; ordenadas por nome.
 */
export function categoryChoices(
  index: readonly Category[],
  associated: readonly Category[],
): CategoryChoice[] {
  const byId = new Map<string, CategoryChoice>()
  for (const category of [...index, ...associated]) {
    if (!byId.has(category.id)) byId.set(category.id, { id: category.id, name: category.name })
  }
  return [...byId.values()].sort((a, b) => collator.compare(a.name, b.name))
}

/** Filtra por trecho do nome, sem maiúsculas e acentos; as selecionadas continuam visíveis. */
export function filterChoices(
  choices: readonly CategoryChoice[],
  text: string,
  selection: ReadonlySet<string>,
): CategoryChoice[] {
  const query = normalizeSearchText(text.trim())
  if (query === '') return [...choices]
  return choices.filter(
    (choice) => selection.has(choice.id) || normalizeSearchText(choice.name).includes(query),
  )
}

/** Lista completa a enviar: ids únicos, ordem estável; vazia remove todas. */
export function toAssignment(selection: ReadonlySet<string>): string[] {
  return [...selection]
}

export function isSelectionDirty(
  selection: ReadonlySet<string>,
  baseline: ReadonlySet<string>,
): boolean {
  if (selection.size !== baseline.size) return true
  for (const id of selection) if (!baseline.has(id)) return true
  return false
}
