// Categoria de material. Sem dependência de React, Next, Redux ou HTTP.

/** Categoria como devolvida pela API. */
export interface MaterialCategory {
  readonly id: string
  readonly name: string
}

export interface MaterialCategoryDraft {
  readonly name: string
}

export interface MaterialCategoryInput {
  readonly name: string
}

export const MATERIAL_CATEGORY_NAME_MAX = 100

export interface MaterialCategoryDraftErrors {
  readonly name?: 'required' | 'too_long'
}

export function validateMaterialCategoryDraft(
  draft: MaterialCategoryDraft,
): MaterialCategoryDraftErrors {
  const name = draft.name.trim()
  if (name === '') return { name: 'required' }
  if (name.length > MATERIAL_CATEGORY_NAME_MAX) return { name: 'too_long' }
  return {}
}

export function toMaterialCategoryInput(draft: MaterialCategoryDraft): MaterialCategoryInput {
  return { name: draft.name.trim() }
}
