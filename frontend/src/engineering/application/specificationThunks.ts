import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import type {
  ContentRequest,
  CreateVersionRequest,
  SpecificationVersion,
  SpecificationVersionSummary,
} from '../domain/specification'
import { SPECIFICATION_PAGE_SIZE, specificationPageOffset } from '../domain/specificationPagination'
import { engineeringThunks } from './engineeringThunk'
import type { EngineeringDeps } from './ports'

const createSpecificationThunk = engineeringThunks<EngineeringDeps>()

/** Página `page` das versões da variante, na ordem do servidor. */
export const loadVersionPage = createSpecificationThunk<
  SpecificationVersionSummary[],
  { variantId: string; page: number }
>('engineering/versions/loadPage', ({ variantId, page }, extra) =>
  extra.specificationGateway.listVersions(
    variantId,
    { limit: SPECIFICATION_PAGE_SIZE, offset: specificationPageOffset(page) },
    extra.requestScope.signal(),
  ),
)

/** A versão vigente da variante; `null` quando não há (a variante continua vendável). */
export const loadCurrentVersion = createSpecificationThunk<
  SpecificationVersion | null,
  { variantId: string }
>('engineering/versions/loadCurrent', ({ variantId }, extra) =>
  extra.specificationGateway.getCurrent(variantId, extra.requestScope.signal()),
)

export const loadVersion = createSpecificationThunk<SpecificationVersion, { id: string }>(
  'engineering/versions/load',
  ({ id }, extra) => extra.specificationGateway.getVersion(id, extra.requestScope.signal()),
)

/** Uma criação por chamada, com a chave da intenção; nunca repetida automaticamente. */
export const createVersion = createSpecificationThunk<
  SpecificationVersion,
  { variantId: string; idempotencyKey: string; request: CreateVersionRequest }
>('engineering/versions/create', ({ variantId, idempotencyKey, request }, extra) =>
  extra.specificationGateway.createVersion(variantId, idempotencyKey, request),
)

/** Salva o conteúdo inteiro com o `revision` lido; sem chave e nunca repetido. */
export const replaceSpecificationContent = createSpecificationThunk<
  SpecificationVersion,
  { id: string; request: ContentRequest }
>('engineering/versions/replaceContent', ({ id, request }, extra) =>
  extra.specificationGateway.replaceContent(id, request),
)

export const deleteDraft = createSpecificationThunk<void, { id: string }>(
  'engineering/versions/deleteDraft',
  ({ id }, extra) => extra.specificationGateway.deleteDraft(id),
)

export const approveVersion = createSpecificationThunk<
  SpecificationVersion,
  { id: string; revision: number }
>('engineering/versions/approve', ({ id, revision }, extra) =>
  extra.specificationGateway.approve(id, revision),
)

export const obsoleteVersion = createSpecificationThunk<SpecificationVersion, { id: string }>(
  'engineering/versions/obsolete',
  ({ id }, extra) => extra.specificationGateway.obsolete(id),
)

/** Chave de idempotência nova para uma intenção de criação (gerador injetado no store). */
export const issueVersionIdempotencyKey =
  (): ThunkAction<string, IdentityRootState, IdentityDeps & EngineeringDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    extra.newIdempotencyKey()
