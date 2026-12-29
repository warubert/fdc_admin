// Nomes dos produtos referenciados em coleções e seções (research R6).
import type { PublishedProduct } from './publication'

export interface ProductNameEntry {
  readonly name: string | null
  /** `false`: não aparece na loja. */
  readonly visible: boolean
}

export function resolveNames(
  ids: readonly string[],
  published: readonly PublishedProduct[],
  catalogLookup: (id: string) => string | null,
): Record<string, ProductNameEntry> {
  const byId = new Map(published.map((item) => [item.productId, item]))
  return Object.fromEntries(
    ids.map((id) => {
      const item = byId.get(id)
      const entry = item
        ? { name: item.name, visible: item.visible }
        : { name: catalogLookup(id), visible: false }
      return [id, entry]
    }),
  )
}
