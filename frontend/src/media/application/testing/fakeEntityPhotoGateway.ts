// Apenas para testes: gateway de foto única configurável, com registro de chamadas.
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import type { EntityPhoto, PhotoOwner } from '../../domain/entityPhoto'
import type { EntityPhotoGateway, Result } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeEntityPhotoResponses {
  download: Responder<[string, AbortSignal | undefined], Blob>
  upload: Responder<[string, Blob], EntityPhoto>
  remove: Responder<[string], void>
}

export interface FakeEntityPhotoGateway extends EntityPhotoGateway {
  calls: { download: string[]; upload: { id: string; file: Blob }[]; remove: string[] }
  respond<K extends keyof FakeEntityPhotoResponses>(
    method: K,
    responder: FakeEntityPhotoResponses[K],
  ): void
}

export function entityPhoto(overrides: Partial<EntityPhoto> = {}): EntityPhoto {
  return {
    contentType: 'image/jpeg',
    sizeBytes: 2048,
    updatedAt: '2026-12-27T12:00:00Z',
    ...overrides,
  }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Padrão: download de um blob JPEG pequeno; envio devolve uma foto nova; remoção aceita. */
export function createFakeEntityPhotoGateway(
  responses: Partial<FakeEntityPhotoResponses> = {},
): FakeEntityPhotoGateway {
  const current: FakeEntityPhotoResponses = {
    download: () => okResult(new Blob(['img'], { type: 'image/jpeg' })),
    upload: () => okResult(entityPhoto({ updatedAt: '2026-12-27T13:00:00Z' })),
    remove: okResult(undefined),
    ...responses,
  }
  const calls: FakeEntityPhotoGateway['calls'] = { download: [], upload: [], remove: [] }
  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    download(id, signal) {
      calls.download.push(id)
      return run(current.download, [id, signal])
    },
    upload(id, file) {
      calls.upload.push({ id, file })
      return run(current.upload, [id, file])
    },
    remove(id) {
      calls.remove.push(id)
      return run(current.remove, [id])
    },
  }
}

export type FakePhotoGateways = Record<PhotoOwner, FakeEntityPhotoGateway>

export function createFakePhotoGateways(
  overrides: Partial<FakePhotoGateways> = {},
): FakePhotoGateways {
  return {
    product: createFakeEntityPhotoGateway(),
    material: createFakeEntityPhotoGateway(),
    ...overrides,
  }
}
