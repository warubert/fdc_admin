import { PLACEMENT_LABELS } from '../../content/domain/banner'
import type { CollectionSummary } from '../domain/collection'
import type { Section } from '../domain/homepage'

/** Resumo de uma seção por tipo (contracts/ui-routes.md). */
export function sectionSummary(
  section: Section,
  collections: readonly CollectionSummary[],
  collectionsLoaded: boolean,
): string {
  switch (section.kind) {
    case 'hero_banners':
      return `Banners — ${PLACEMENT_LABELS[section.bannerPlacement]}`
    case 'featured_collection': {
      const found = collections.find((item) => item.id === section.collectionId)
      const fallback = collectionsLoaded ? 'Coleção removida' : '…'
      return `Coleção em destaque — ${found?.name ?? fallback}`
    }
    case 'featured_products': {
      const count = section.productIds.length
      return `Produtos em destaque — ${count} ${count === 1 ? 'produto' : 'produtos'}`
    }
    case 'text':
      return `Texto — ${section.title || section.body.slice(0, 60)}`
  }
}
