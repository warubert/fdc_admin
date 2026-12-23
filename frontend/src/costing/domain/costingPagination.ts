// Paginação das listas do custeio (25 por página). Sem dependência de React, Next, Redux ou HTTP.
import { pageOffset } from '../../catalog/domain/listPagination'

export const COSTING_PAGE_SIZE = 25

export const costingPageOffset = (page: number) => pageOffset(page, COSTING_PAGE_SIZE)
