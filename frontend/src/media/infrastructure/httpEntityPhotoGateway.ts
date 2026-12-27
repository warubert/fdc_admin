import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { paths as MaterialsPaths } from '../../api/generated/materials'
import type { PhotoErrorReason } from '../../catalog/domain/category'
import {
  attempt,
  COMMON_ERRORS,
  errorFrom,
  errorWithCode,
  failure,
  noContent,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { CredentialStore } from '../../identity/application/ports'
import type { EntityPhotoGateway, Result } from '../application/ports'
import type { EntityPhoto } from '../domain/entityPhoto'
import { toEntityPhoto } from './entityPhotoDto'

export interface HttpEntityPhotoGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const READ_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const UPLOAD_ERRORS: StatusMap = { ...READ_ERRORS, 422: 'validation' }
const UPLOAD_REASONS: ReadonlySet<PhotoErrorReason> = new Set<PhotoErrorReason>([
  'unsupported_photo_type',
  'photo_too_large',
])

type Reply = { data?: unknown; error?: unknown; response: Response }

/** As três chamadas da rota `.../photo` de um recurso, já com o caminho tipado. */
interface PhotoRoute {
  get(id: string, signal?: AbortSignal): Promise<Reply>
  put(id: string, file: Blob): Promise<Reply>
  delete(id: string): Promise<Reply>
}

/** Envio do arquivo cru como corpo, sem multipart; o servidor lê o tipo pela assinatura. */
const rawBody = (file: Blob) => ({
  body: file as never,
  bodySerializer: (body: unknown) => body as Blob,
  headers: { 'Content-Type': file.type || 'application/octet-stream' },
})

function photoGateway(route: PhotoRoute): EntityPhotoGateway {
  return {
    download: (id, signal) =>
      attempt(async (): Promise<Result<Blob>> => {
        const { data, response } = await route.get(id, signal)
        if (response.status !== 200) return errorFrom(response, READ_ERRORS)
        return data instanceof Blob ? { ok: true, value: data } : failure({ kind: 'unexpected' })
      }),

    upload: (id, file) =>
      attempt(async (): Promise<Result<EntityPhoto>> => {
        const { data, error, response } = await route.put(id, file)
        if (response.status !== 200) {
          return errorWithCode(response, error, UPLOAD_ERRORS, UPLOAD_REASONS)
        }
        const photo = toEntityPhoto(data)
        return photo ? { ok: true, value: photo } : failure({ kind: 'unexpected' })
      }),

    remove: (id) =>
      attempt(async () => {
        const { response } = await route.delete(id)
        return noContent(response, READ_ERRORS)
      }),
  }
}

/**
 * Foto do produto (`/catalog/products/{id}/photo`) sobre o cliente autenticado. Só o download é
 * repetido após renovar a sessão. Nada vai para log.
 */
export function createHttpProductPhotoGateway(
  options: HttpEntityPhotoGatewayOptions,
): EntityPhotoGateway {
  const client = createAuthorizedClient<CatalogPaths>(options)
  const PATH = '/api/v1/admin/catalog/products/{product_id}/photo'
  const path = (id: string) => ({ params: { path: { product_id: id } } })
  return photoGateway({
    get: (id, signal) => client.GET(PATH, { ...path(id), parseAs: 'blob', signal }),
    put: (id, file) => client.PUT(PATH, { ...path(id), ...rawBody(file) }),
    delete: (id) => client.DELETE(PATH, path(id)),
  })
}

/** Foto do material (`/materials/{id}/photo`), com as mesmas regras da foto do produto. */
export function createHttpMaterialPhotoGateway(
  options: HttpEntityPhotoGatewayOptions,
): EntityPhotoGateway {
  const client = createAuthorizedClient<MaterialsPaths>(options)
  const PATH = '/api/v1/admin/materials/{material_id}/photo'
  const path = (id: string) => ({ params: { path: { material_id: id } } })
  return photoGateway({
    get: (id, signal) => client.GET(PATH, { ...path(id), parseAs: 'blob', signal }),
    put: (id, file) => client.PUT(PATH, { ...path(id), ...rawBody(file) }),
    delete: (id) => client.DELETE(PATH, path(id)),
  })
}
