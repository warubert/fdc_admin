import type { ProductDeps } from '../../catalog/application/ports'
import { hasPermission } from '../../identity/domain/identity'
import { selectActiveMembership } from '../../identity/state/selectors'
import { resolveNames, type ProductNameEntry } from '../domain/productNames'
import type { PublishedProduct, StorefrontError } from '../domain/publication'
import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import type { StorefrontDeps } from './ports'

const PAGE = 100
const MAX_PAGES = 10

type Deps = StorefrontDeps & Pick<ProductDeps, 'productGateway'>

const create = catalogThunkCreator<Deps, StorefrontError>()

/**
 * Nomes dos produtos referenciados: lista de publicados (até 10 páginas de 100) e, para os
 * ausentes, o catálogo quando há `catalog.products.read`.
 */
export const loadProductNames = create<
  Record<string, ProductNameEntry>,
  { ids: readonly string[] }
>('storefront/loadProductNames', async ({ ids }, tools) => {
  const { extra, getState, rejectWithValue, fulfillWithValue } = tools
  const discarded = () => rejectWithValue({ kind: 'unexpected' }, { discarded: true })
  const published: PublishedProduct[] = []
  for (let page = 0; page < MAX_PAGES && ids.length > 0; page++) {
    const outcome = await settle(tools, () =>
      extra.storefrontGateway.listPublished(
        { limit: PAGE, offset: page * PAGE },
        extra.requestScope.signal(),
      ),
    )
    if (outcome.discarded) return discarded()
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    const { items, total } = outcome.result.value
    published.push(...items)
    if (items.length === 0 || published.length >= total) break
  }

  const known = new Set(published.map((item) => item.productId))
  const membership = selectActiveMembership(getState())
  const names = new Map<string, string>()
  if (membership && hasPermission(membership, 'catalog.products.read')) {
    const version = getState().identity.tenantContextVersion
    for (const id of ids.filter((value) => !known.has(value))) {
      // Uma falha só deixa o produto sem nome.
      const result = await extra.productGateway.get(id, extra.requestScope.signal())
      if (getState().identity.tenantContextVersion !== version) return discarded()
      if (result.ok) names.set(id, result.value.name)
    }
  }
  return fulfillWithValue(resolveNames(ids, published, (id) => names.get(id) ?? null))
})
