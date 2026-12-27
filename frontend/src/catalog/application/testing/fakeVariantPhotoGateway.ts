// Apenas para testes: gateway de fotos configurável e object URLs registradas.
import type { VariantPhoto } from '../../domain/variantPhoto'
import type { ObjectUrls, Result, VariantPhotoGateway } from '../ports'
import { okResult } from './fakeCategoryGateway'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeVariantPhotoResponses {
  list: Responder<[string, AbortSignal | undefined], VariantPhoto[]>
  download: Responder<[string, string, AbortSignal | undefined], Blob>
  upload: Responder<[string, Blob], VariantPhoto>
  reorder: Responder<[string, readonly string[]], void>
  remove: Responder<[string, string], void>
}

export interface FakeVariantPhotoGateway extends VariantPhotoGateway {
  calls: {
    list: string[]
    download: { variantId: string; photoId: string }[]
    upload: { variantId: string; file: Blob }[]
    reorder: { variantId: string; photoIds: readonly string[] }[]
    remove: { variantId: string; photoId: string }[]
  }
  respond<K extends keyof FakeVariantPhotoResponses>(
    method: K,
    responder: FakeVariantPhotoResponses[K],
  ): void
}

export function variantPhoto(overrides: Partial<VariantPhoto> = {}): VariantPhoto {
  return {
    id: 'p-1',
    variantId: 'v-1',
    contentType: 'image/jpeg',
    sizeBytes: 2048,
    position: 0,
    createdAt: '2026-12-20T13:00:00Z',
    ...overrides,
  }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Padrão: nenhuma foto; o conteúdo baixado é um blob JPEG pequeno. */
export function createFakeVariantPhotoGateway(
  responses: Partial<FakeVariantPhotoResponses> = {},
): FakeVariantPhotoGateway {
  const current: FakeVariantPhotoResponses = {
    list: okResult([]),
    download: () => okResult(new Blob(['img'], { type: 'image/jpeg' })),
    upload: (variantId) => okResult(variantPhoto({ variantId, id: 'p-new' })),
    reorder: okResult(undefined),
    remove: okResult(undefined),
    ...responses,
  }
  const calls: FakeVariantPhotoGateway['calls'] = {
    list: [],
    download: [],
    upload: [],
    reorder: [],
    remove: [],
  }
  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    list(variantId, signal) {
      calls.list.push(variantId)
      return run(current.list, [variantId, signal])
    },
    download(variantId, photoId, signal) {
      calls.download.push({ variantId, photoId })
      return run(current.download, [variantId, photoId, signal])
    },
    upload(variantId, file) {
      calls.upload.push({ variantId, file })
      return run(current.upload, [variantId, file])
    },
    reorder(variantId, photoIds) {
      calls.reorder.push({ variantId, photoIds })
      return run(current.reorder, [variantId, photoIds])
    },
    remove(variantId, photoId) {
      calls.remove.push({ variantId, photoId })
      return run(current.remove, [variantId, photoId])
    },
  }
}

export interface FakeObjectUrls extends ObjectUrls {
  /** URLs criadas e ainda não revogadas. */
  live: Set<string>
  created: string[]
  revoked: string[]
}

/** Object URLs determinísticas (`blob:foto-1`, ...), sem depender do navegador. */
export function createFakeObjectUrls(): FakeObjectUrls {
  let next = 0
  const urls: FakeObjectUrls = {
    live: new Set(),
    created: [],
    revoked: [],
    create() {
      next += 1
      const url = `blob:foto-${next}`
      urls.live.add(url)
      urls.created.push(url)
      return url
    },
    revoke(url) {
      urls.live.delete(url)
      urls.revoked.push(url)
    },
  }
  return urls
}
