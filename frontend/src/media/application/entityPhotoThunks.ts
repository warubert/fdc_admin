import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import { catalogThunkCreator, DISCARDED, settle } from '../../catalog/application/catalogThunk'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import type { EntityPhoto, PhotoOwner } from '../domain/entityPhoto'
import type { EntityPhotoDeps } from './ports'

const createPhotoThunk = catalogThunkCreator<EntityPhotoDeps>()

export interface PhotoTarget {
  owner: PhotoOwner
  id: string
}

/**
 * Baixa a imagem com o token e devolve só a object URL (texto serializável). A URL é criada
 * depois de conferir que a loja não mudou; quem a recebe deve revogá-la (`releaseObjectUrls`).
 */
export const loadEntityPhotoUrl = createPhotoThunk<string, PhotoTarget>(
  'entityPhoto/loadContent',
  async ({ owner, id }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.photoGateways[owner].download(id, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(extra.objectUrls.create(outcome.result.value))
  },
)

/** Revoga object URLs criadas por `loadEntityPhotoUrl`. */
export const releaseObjectUrls =
  (
    urls: readonly string[],
  ): ThunkAction<void, IdentityRootState, IdentityDeps & EntityPhotoDeps, UnknownAction> =>
  (_dispatch, _getState, extra) => {
    for (const url of urls) extra.objectUrls.revoke(url)
  }

/** Envia ou troca a foto; devolve os novos metadados. Nunca repete o envio. */
export const uploadEntityPhoto = createPhotoThunk<EntityPhoto, PhotoTarget & { file: Blob }>(
  'entityPhoto/upload',
  async ({ owner, id, file }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.photoGateways[owner].upload(id, file))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const removeEntityPhoto = createPhotoThunk<void, PhotoTarget>(
  'entityPhoto/remove',
  async ({ owner, id }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.photoGateways[owner].remove(id))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(undefined)
  },
)
