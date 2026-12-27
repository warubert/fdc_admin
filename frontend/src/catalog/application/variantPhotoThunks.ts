import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import type { VariantPhoto } from '../domain/variantPhoto'
import { catalogThunkCreator, DISCARDED, settle } from './catalogThunk'
import type { VariantPhotoDeps } from './ports'

const createPhotoThunk = catalogThunkCreator<VariantPhotoDeps>()

export const loadVariantPhotos = createPhotoThunk<VariantPhoto[], { variantId: string }>(
  'variantPhotos/load',
  async ({ variantId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.variantPhotoGateway.list(variantId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue([...outcome.result.value].sort((a, b) => a.position - b.position))
  },
)

/**
 * Baixa a imagem com o token e devolve só a object URL (texto serializável). A URL é criada
 * depois de conferir que a loja não mudou; quem a recebe deve revogá-la (`releasePhotoUrls`).
 */
export const loadPhotoUrl = createPhotoThunk<string, { variantId: string; photoId: string }>(
  'variantPhotos/loadContent',
  async ({ variantId, photoId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () =>
      extra.variantPhotoGateway.download(variantId, photoId, extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(extra.objectUrls.create(outcome.result.value))
  },
)

/** Revoga object URLs criadas por `loadPhotoUrl` (ao desmontar, trocar de loja ou remover). */
export const releasePhotoUrls =
  (
    urls: readonly string[],
  ): ThunkAction<void, IdentityRootState, IdentityDeps & VariantPhotoDeps, UnknownAction> =>
  (_dispatch, _getState, extra) => {
    for (const url of urls) extra.objectUrls.revoke(url)
  }

/** Envia o arquivo ao fim da lista; nunca repete o envio. */
export const uploadVariantPhoto = createPhotoThunk<VariantPhoto, { variantId: string; file: Blob }>(
  'variantPhotos/upload',
  async ({ variantId, file }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.variantPhotoGateway.upload(variantId, file))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const reorderVariantPhotos = createPhotoThunk<
  void,
  { variantId: string; photoIds: readonly string[] }
>('variantPhotos/reorder', async ({ variantId, photoIds }, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.variantPhotoGateway.reorder(variantId, photoIds))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(undefined)
})

export const removeVariantPhoto = createPhotoThunk<void, { variantId: string; photoId: string }>(
  'variantPhotos/remove',
  async ({ variantId, photoId }, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.variantPhotoGateway.remove(variantId, photoId))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(undefined)
  },
)
