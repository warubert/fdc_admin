import { describe, expect, it } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { createRecordingStore } from '../../identity/application/testing/recordingStore'
import { tenantContextReset } from '../../identity/state/events'
import type { Result } from './ports'
import { failResult, okResult } from './testing/fakeCategoryGateway'
import {
  createFakeObjectUrls,
  createFakeVariantPhotoGateway,
  variantPhoto,
} from './testing/fakeVariantPhotoGateway'
import {
  loadPhotoUrl,
  loadVariantPhotos,
  releasePhotoUrls,
  removeVariantPhoto,
  reorderVariantPhotos,
  uploadVariantPhoto,
} from './variantPhotoThunks'

function setup(gateway = createFakeVariantPhotoGateway()) {
  const objectUrls = createFakeObjectUrls()
  const recording = createRecordingStore({ variantPhotoGateway: gateway, objectUrls })
  return { ...recording, gateway, objectUrls }
}

describe('loadVariantPhotos', () => {
  it('devolve as fotos na ordem da posição', async () => {
    const { store } = setup(
      createFakeVariantPhotoGateway({
        list: okResult([
          variantPhoto({ id: 'b', position: 1 }),
          variantPhoto({ id: 'a', position: 0 }),
        ]),
      }),
    )
    const result = await store.dispatch(loadVariantPhotos({ variantId: 'v1' }))
    expect((result.payload as { id: string }[]).map((photo) => photo.id)).toEqual(['a', 'b'])
  })

  it('falha rejeita com o erro', async () => {
    const { store } = setup(createFakeVariantPhotoGateway({ list: failResult('not_found') }))
    const result = await store.dispatch(loadVariantPhotos({ variantId: 'v1' }))
    expect(result.payload).toEqual({ kind: 'not_found' })
  })
})

describe('loadPhotoUrl', () => {
  it('baixa o conteúdo com o token e devolve só a object URL (texto)', async () => {
    const { store, gateway, objectUrls } = setup()
    const result = await store.dispatch(loadPhotoUrl({ variantId: 'v1', photoId: 'p1' }))
    expect(result.payload).toBe('blob:foto-1')
    expect(gateway.calls.download).toEqual([{ variantId: 'v1', photoId: 'p1' }])
    expect([...objectUrls.live]).toEqual(['blob:foto-1'])
  })

  it('troca de loja durante o download: nenhuma URL é criada', async () => {
    const pending = deferred<Result<Blob>>()
    const { store, objectUrls } = setup(
      createFakeVariantPhotoGateway({ download: () => pending.promise }),
    )
    const running = store.dispatch(loadPhotoUrl({ variantId: 'v1', photoId: 'p1' }))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    pending.resolve(okResult(new Blob(['x'])))
    expect((await running).meta).toMatchObject({ discarded: true })
    expect(objectUrls.created).toEqual([])
  })

  it('falha não cria URL', async () => {
    const { store, objectUrls } = setup(
      createFakeVariantPhotoGateway({ download: failResult('network') }),
    )
    const result = await store.dispatch(loadPhotoUrl({ variantId: 'v1', photoId: 'p1' }))
    expect(result.payload).toEqual({ kind: 'network' })
    expect(objectUrls.created).toEqual([])
  })
})

describe('releasePhotoUrls', () => {
  it('revoga as URLs informadas', async () => {
    const { store, objectUrls } = setup()
    await store.dispatch(loadPhotoUrl({ variantId: 'v1', photoId: 'p1' }))
    await store.dispatch(loadPhotoUrl({ variantId: 'v1', photoId: 'p2' }))
    store.dispatch(releasePhotoUrls(['blob:foto-1', 'blob:foto-2']))
    expect(objectUrls.live.size).toBe(0)
  })
})

describe('mutações', () => {
  it('enviam uma vez e devolvem o resultado do servidor', async () => {
    const { store, gateway } = setup()
    const file = new Blob(['x'], { type: 'image/png' })
    const uploaded = await store.dispatch(uploadVariantPhoto({ variantId: 'v1', file }))
    expect(uploaded.payload).toMatchObject({ id: 'p-new' })
    await store.dispatch(reorderVariantPhotos({ variantId: 'v1', photoIds: ['b', 'a'] }))
    await store.dispatch(removeVariantPhoto({ variantId: 'v1', photoId: 'a' }))
    expect(gateway.calls.upload).toEqual([{ variantId: 'v1', file }])
    expect(gateway.calls.reorder).toEqual([{ variantId: 'v1', photoIds: ['b', 'a'] }])
    expect(gateway.calls.remove).toEqual([{ variantId: 'v1', photoId: 'a' }])
  })

  it('envio recusado preserva o motivo e não repete', async () => {
    const { store, gateway } = setup(
      createFakeVariantPhotoGateway({
        upload: { ok: false, error: { kind: 'conflict', reason: 'photo_limit_reached' } },
      }),
    )
    const result = await store.dispatch(
      uploadVariantPhoto({ variantId: 'v1', file: new Blob(['x']) }),
    )
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'photo_limit_reached' })
    expect(gateway.calls.upload).toHaveLength(1)
  })
})
