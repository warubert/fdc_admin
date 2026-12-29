import { pageOffset } from '../../catalog/domain/listPagination'
import { PUBLISHED_PAGE_SIZE } from '../domain/publication'
import type { PublishedPage } from './ports'
import { storefrontThunk } from './storefrontThunk'

/** Página do seletor; fica no diálogo, sem tocar na lista da aba "Produtos publicados". */
export const listPublishedForPicker = storefrontThunk<PublishedPage, { page: number }>(
  'storefront/listPublishedForPicker',
  (extra, { page }) =>
    extra.storefrontGateway.listPublished(
      { limit: PUBLISHED_PAGE_SIZE, offset: pageOffset(page, PUBLISHED_PAGE_SIZE) },
      extra.requestScope.signal(),
    ),
)
