import { isAmbiguous } from '../../shared/application/gatewayThunk'
import type { CollectionSummary } from '../domain/collection'
import type { Homepage, Section, SectionInput } from '../domain/homepage'
import { storefrontThunk } from './storefrontThunk'

const OPTIONS_PAGE = 100
const OPTIONS_MAX_PAGES = 10

export const loadHomepage = storefrontThunk<Homepage>('storefront/loadHomepage', (extra) =>
  extra.storefrontGateway.getHomepage(extra.requestScope.signal()),
)

/** Coleções para o select e os resumos: páginas de 100 até uma incompleta, no máximo 10. */
export const loadCollectionOptions = storefrontThunk<CollectionSummary[]>(
  'storefront/loadCollectionOptions',
  async (extra) => {
    const items: CollectionSummary[] = []
    for (let page = 0; page < OPTIONS_MAX_PAGES; page++) {
      const result = await extra.storefrontGateway.listCollections(
        { limit: OPTIONS_PAGE, offset: page * OPTIONS_PAGE },
        extra.requestScope.signal(),
      )
      if (!result.ok) return result
      items.push(...result.value)
      if (result.value.length < OPTIONS_PAGE) break
    }
    return { ok: true, value: items }
  },
)

/**
 * Não idempotente (research R9): numa resposta ambígua a homepage é relida antes de a tela voltar
 * a oferecer o envio; nada é reenviado.
 */
export const createSection = storefrontThunk<Section, SectionInput>(
  'storefront/createSection',
  async (extra, input, dispatch) => {
    const result = await extra.storefrontGateway.createSection(input)
    if (!result.ok && isAmbiguous(result.error)) {
      await dispatch(loadHomepage())
    }
    return result
  },
)

export const saveSection = storefrontThunk<Section, { id: string; input: SectionInput }>(
  'storefront/saveSection',
  (extra, { id, input }) => extra.storefrontGateway.saveSection(id, input),
)

export const deleteSection = storefrontThunk<void, { id: string }>(
  'storefront/deleteSection',
  (extra, { id }) => extra.storefrontGateway.deleteSection(id),
)

export const reorderSections = storefrontThunk<Homepage, { sectionIds: string[] }>(
  'storefront/reorderSections',
  (extra, { sectionIds }) => extra.storefrontGateway.reorderSections(sectionIds),
)

export const publishHomepage = storefrontThunk<Homepage>('storefront/publishHomepage', (extra) =>
  extra.storefrontGateway.publishHomepage(),
)

export const unpublishHomepage = storefrontThunk<Homepage>(
  'storefront/unpublishHomepage',
  (extra) => extra.storefrontGateway.unpublishHomepage(),
)
