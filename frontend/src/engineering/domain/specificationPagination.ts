// Paginação da lista de versões. Sem dependência de React, Next, Redux ou HTTP.
import { pageOffset } from '../../catalog/domain/listPagination'

export const SPECIFICATION_PAGE_SIZE = 25

export const specificationPageOffset = (page: number) => pageOffset(page, SPECIFICATION_PAGE_SIZE)
