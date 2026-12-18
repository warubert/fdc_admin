// Formato de transporte da categoria, comum às rotas de categorias e de produto.
import type { Category } from '../domain/category'
import { isRecord } from './catalogHttp'

export interface CategoryDto {
  id: string
  name: string
  slug: string
  parent_category_id: string | null
}

export function isCategoryDto(value: unknown): value is CategoryDto {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string' &&
    (value.parent_category_id === null || typeof value.parent_category_id === 'string')
  )
}

export const toCategory = (dto: CategoryDto): Category => ({
  id: dto.id,
  name: dto.name,
  slug: dto.slug,
  parentId: dto.parent_category_id,
})
