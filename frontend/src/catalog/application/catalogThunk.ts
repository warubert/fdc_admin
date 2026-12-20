import { createAsyncThunk, type ThunkDispatch, type UnknownAction } from '@reduxjs/toolkit'
import type { IdentityDeps } from '../../identity/application/ports'
import { handleForbidden } from '../../identity/application/thunks'
import type { IdentityRootState } from '../../identity/state/types'
import type { CatalogError, CatalogErrorKind } from '../domain/category'
import type { CategoryDeps, ProductDeps, VariantDeps } from './ports'

/** `discarded`: a loja ou a sessão mudou durante a chamada; o resultado não vale mais. */
export interface CatalogRejectedMeta {
  discarded: boolean
}

/** Criador de thunks do catálogo cujo `extra` traz a identidade e as portas `Deps`. */
export function catalogThunkCreator<Deps, E extends { kind: CatalogErrorKind } = CatalogError>() {
  return createAsyncThunk.withTypes<{
    state: IdentityRootState
    dispatch: ThunkDispatch<IdentityRootState, IdentityDeps & Deps, UnknownAction>
    extra: IdentityDeps & Deps
    rejectValue: E
    rejectedMeta: CatalogRejectedMeta
  }>()
}

/** Thunks de categorias (Etapa 4). */
export const createCatalogThunk = catalogThunkCreator<CategoryDeps>()
export const createProductThunk = catalogThunkCreator<ProductDeps>()
export const createVariantThunk = catalogThunkCreator<VariantDeps>()

const contextVersion = (state: IdentityRootState) => state.identity.tenantContextVersion

export interface ThunkTools {
  getState: () => IdentityRootState
  dispatch: ThunkDispatch<IdentityRootState, IdentityDeps, UnknownAction>
}

/**
 * Executa a chamada e decide o resultado: descarta se a versão de contexto mudou; em `403`,
 * recarrega papel e permissões antes de rejeitar.
 */
export async function settle<T, E extends { kind: CatalogErrorKind } = CatalogError>(
  { getState, dispatch }: ThunkTools,
  call: () => Promise<{ ok: true; value: T } | { ok: false; error: E }>,
): Promise<
  | { discarded: true }
  | { discarded: false; result: { ok: true; value: T } | { ok: false; error: E } }
> {
  const version = contextVersion(getState())
  const result = await call()
  if (contextVersion(getState()) !== version) return { discarded: true }
  if (!result.ok && result.error.kind === 'forbidden') {
    await dispatch(handleForbidden())
    if (contextVersion(getState()) !== version) return { discarded: true }
  }
  return { discarded: false, result }
}

/** Valor do rejeitado de descarte; quem trata o resultado olha `meta.discarded`. */
export const DISCARDED: CatalogError = { kind: 'unexpected' }
