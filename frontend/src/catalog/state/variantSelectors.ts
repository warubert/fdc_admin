import { createSelector } from '@reduxjs/toolkit'
import { optionColors, optionNameSuggestions } from '../domain/variant'
import type { VariantsState } from './variantsSlice'

/** Parte do estado raiz que as variantes conhecem. */
export interface VariantsRootState {
  variants: VariantsState
}

export const selectVariantPage = (state: VariantsRootState) => state.variants

/** Variante aberta pela página de estoque (localizada na lista do produto). */
export const selectLocatedVariant = (state: VariantsRootState) => state.variants.located

/** Nomes de opção já usados nas variantes carregadas (sugestões do formulário). */
export const selectOptionNameSuggestions = createSelector(
  [(state: VariantsRootState) => state.variants.items],
  optionNameSuggestions,
)

/** Tons já usados nas variantes carregadas, por nome e valor da opção (ADR-040). */
export const selectOptionColors = createSelector(
  [(state: VariantsRootState) => state.variants.items],
  optionColors,
)
