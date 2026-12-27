import { describe, expect, it } from 'vitest'
import { okResult, failResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { createFakeObjectUrls } from '../../catalog/application/testing/fakeVariantPhotoGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { createRecordingStore } from '../../identity/application/testing/recordingStore'
import { tenantContextReset } from '../../identity/state/events'
import {
  loadEntityPhotoUrl,
  releaseObjectUrls,
  removeEntityPhoto,
  uploadEntityPhoto,
} from './entityPhotoThunks'
import type { Result } from './ports'
import {
  createFakeEntityPhotoGateway,
  createFakePhotoGateways,
  entityPhoto,
} from './testing/fakeEntityPhotoGateway'

function setup(photoGateways = createFakePhotoGateways()) {
  const objectUrls = createFakeObjectUrls()
  const recording = createRecordingStore({ photoGateways, objectUrls })
  return { ...recording, photoGateways, objectUrls }
}

describe('loadEntityPhotoUrl', () => {
  it('usa o gateway do dono e devolve só a object URL', async () => {
    const { store, photoGateways, objectUrls } = setup()
    const result = await store.dispatch(loadEntityPhotoUrl({ owner: 'material', id: 'm1' }))
    expect(result.payload).toBe('blob:foto-1')
    expect(photoGateways.material.calls.download).toEqual(['m1'])
    expect(photoGateways.product.calls.download).toEqual([])
    expect([...objectUrls.live]).toEqual(['blob:foto-1'])
  })

  it('troca de loja durante o download: nenhuma URL é criada', async () => {
    const pending = deferred<Result<Blob>>()
    const { store, objectUrls } = setup(
      createFakePhotoGateways({
        product: createFakeEntityPhotoGateway({ download: () => pending.promise }),
      }),
    )
    const promise = store.dispatch(loadEntityPhotoUrl({ owner: 'product', id: 'p1' }))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    pending.resolve(okResult(new Blob(['x'])))
    const result = await promise
    expect(result.meta).toMatchObject({ discarded: true })
    expect(objectUrls.created).toEqual([])
  })

  it('falha rejeita com o erro', async () => {
    const { store } = setup(
      createFakePhotoGateways({
        product: createFakeEntityPhotoGateway({ download: failResult('not_found') }),
      }),
    )
    const result = await store.dispatch(loadEntityPhotoUrl({ owner: 'product', id: 'p1' }))
    expect(result.payload).toEqual({ kind: 'not_found' })
  })
})

describe('releaseObjectUrls', () => {
  it('revoga as URLs informadas', async () => {
    const { store, objectUrls } = setup()
    await store.dispatch(loadEntityPhotoUrl({ owner: 'product', id: 'p1' }))
    store.dispatch(releaseObjectUrls(['blob:foto-1']))
    expect(objectUrls.live.size).toBe(0)
  })
})

describe('uploadEntityPhoto', () => {
  it('envia o arquivo ao gateway do dono e devolve os metadados', async () => {
    const photo = entityPhoto({ contentType: 'image/png' })
    const { store, photoGateways } = setup(
      createFakePhotoGateways({
        product: createFakeEntityPhotoGateway({ upload: okResult(photo) }),
      }),
    )
    const file = new Blob(['x'], { type: 'image/png' })
    const result = await store.dispatch(uploadEntityPhoto({ owner: 'product', id: 'p1', file }))
    expect(result.payload).toEqual(photo)
    expect(photoGateways.product.calls.upload).toEqual([{ id: 'p1', file }])
  })

  it('recusa rejeita com o motivo', async () => {
    const { store } = setup(
      createFakePhotoGateways({
        material: createFakeEntityPhotoGateway({
          upload: { ok: false, error: { kind: 'validation', reason: 'photo_too_large' } },
        }),
      }),
    )
    const result = await store.dispatch(
      uploadEntityPhoto({ owner: 'material', id: 'm1', file: new Blob(['x']) }),
    )
    expect(result.payload).toEqual({ kind: 'validation', reason: 'photo_too_large' })
  })
})

describe('removeEntityPhoto', () => {
  it('remove pelo gateway do dono', async () => {
    const { store, photoGateways } = setup()
    const result = await store.dispatch(removeEntityPhoto({ owner: 'material', id: 'm1' }))
    expect(result.meta.requestStatus).toBe('fulfilled')
    expect(photoGateways.material.calls.remove).toEqual(['m1'])
  })
})
