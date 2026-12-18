// Hierarquia de categorias. Sem dependência de React, Next, Redux ou HTTP.
import type { Category } from './category'

/** Opção de categoria pai; `name` nulo = pai fora do índice carregado. */
export interface ParentOption {
  readonly id: string
  readonly name: string | null
}

export type ParentLabel =
  | { readonly kind: 'none' }
  | { readonly kind: 'named'; readonly name: string }
  | { readonly kind: 'unknown' }

/** Filhos, netos etc. de `id`; tolera ciclos já existentes nos dados. */
export function descendantIds(categories: readonly Category[], id: string): Set<string> {
  const children = new Map<string, string[]>()
  for (const category of categories) {
    if (category.parentId === null) continue
    const list = children.get(category.parentId) ?? []
    list.push(category.id)
    children.set(category.parentId, list)
  }
  const found = new Set<string>()
  const pending = [...(children.get(id) ?? [])]
  while (pending.length > 0) {
    const next = pending.pop()!
    if (found.has(next)) continue
    found.add(next)
    pending.push(...(children.get(next) ?? []))
  }
  return found
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })

/**
 * Opções de pai: todas as categorias, sem a categoria em edição e suas descendentes; o pai
 * atual entra mesmo fora do índice. A recusa do servidor continua sendo a decisão final.
 */
export function parentOptions(
  categories: readonly Category[],
  { editingId, currentParentId }: { editingId?: string; currentParentId?: string | null } = {},
): ParentOption[] {
  const excluded = editingId ? descendantIds(categories, editingId) : new Set<string>()
  if (editingId) excluded.add(editingId)
  const options: ParentOption[] = categories
    .filter((category) => !excluded.has(category.id))
    .map((category) => ({ id: category.id, name: category.name }))
    .sort((a, b) => collator.compare(a.name ?? '', b.name ?? ''))
  if (currentParentId && !options.some((option) => option.id === currentParentId)) {
    options.push({ id: currentParentId, name: null })
  }
  return options
}

/** Texto para busca: sem acentos e sem maiúsculas. */
export const normalizeSearchText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')

/** Filtra por trecho do nome, sem diferenciar maiúsculas e acentos; mantém a selecionada. */
export function filterParentOptions(
  options: readonly ParentOption[],
  text: string,
  selectedId: string | null,
): ParentOption[] {
  const query = normalizeSearchText(text.trim())
  if (query === '') return [...options]
  return options.filter(
    (option) =>
      option.id === selectedId ||
      (option.name !== null && normalizeSearchText(option.name).includes(query)),
  )
}

export function parentLabel(
  index: ReadonlyMap<string, Category>,
  parentId: string | null,
): ParentLabel {
  if (parentId === null) return { kind: 'none' }
  const parent = index.get(parentId)
  return parent ? { kind: 'named', name: parent.name } : { kind: 'unknown' }
}
