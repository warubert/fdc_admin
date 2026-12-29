import { pageOffset } from '../../catalog/domain/listPagination'
import type { Page, PageInput } from '../domain/page'
import type { PublicationStatus, Schedule } from '../domain/publication'
import { contentThunk, rereadOnTransition } from './contentThunk'

export const CONTENT_PAGE_SIZE = 25

export const loadPages = contentThunk<Page[], { status?: PublicationStatus; page: number }>(
  'content/loadPages',
  (extra, { status, page }) =>
    extra.contentGateway.listPages(
      { status, limit: CONTENT_PAGE_SIZE, offset: pageOffset(page, CONTENT_PAGE_SIZE) },
      extra.requestScope.signal(),
    ),
)

export const loadPage = contentThunk<Page, { id: string }>('content/loadPage', (extra, { id }) =>
  extra.contentGateway.getPage(id, extra.requestScope.signal()),
)

export const createPage = contentThunk<Page, PageInput>('content/createPage', (extra, input) =>
  extra.contentGateway.createPage(input),
)

export const savePage = contentThunk<Page, { id: string; input: PageInput }>(
  'content/savePage',
  (extra, { id, input }) => extra.contentGateway.savePage(id, input),
)

export const deletePage = contentThunk<void, { id: string }>(
  'content/deletePage',
  (extra, { id }) => extra.contentGateway.deletePage(id),
)

export const publishPage = contentThunk<Page, { id: string }>(
  'content/publishPage',
  (extra, { id }) => extra.contentGateway.publishPage(id),
)

export const schedulePage = contentThunk<Page, { id: string; schedule: Schedule }>(
  'content/schedulePage',
  (extra, { id, schedule }) => extra.contentGateway.schedulePage(id, schedule),
)

/** `409 invalid_transition`: o estado mostrado já não vale, então a página é relida. */
export const unpublishPage = contentThunk<Page, { id: string }>(
  'content/unpublishPage',
  (extra, { id }, dispatch) =>
    rereadOnTransition(extra.contentGateway.unpublishPage(id), () => dispatch(loadPage({ id }))),
)
