import { createSelector } from '@reduxjs/toolkit'
import { optionNameSuggestions } from '../domain/variant'
import type { VariantsState } from './variantsSlice'

/** Parte do estado raiz que as variantes conhecem. */
export interface VariantsRootState {
  variants: VariantsState
}

export const selectVariantPage = (state: VariantsRootState) => state.variants

/** Nomes de opção já usados nas variantes carregadas (sugestões do formulário). */
export const selectOptionNameSuggestions = createSelector(
  [(state: VariantsRootState) => state.variants.items],
  optionNameSuggestions,
)
