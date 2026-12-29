import { describe, expect, it, vi } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { tenantContextReset } from '../../identity/state/events'
import { makeStore } from '../../store/store'
import { loadContentImage } from './imageThunks'
import { contentOk, createFakeContentGateway } from './testing/fakeContentGateway'

function setup() {
  const contentGateway = createFakeContentGateway()
  contentGateway.respond('downloadLogo', contentOk(new Blob(['x'], { type: 'image/png' })))
  const objectUrls = { create: vi.fn(() => 'blob:1'), revoke: vi.fn() }
  const store = makeStore({
    gateway: createFakeIdentityGateway(),
    contentGateway,
    objectUrls,
  })
  return { store, contentGateway, objectUrls }
}

describe('loadContentImage', () => {
  it('devolve só a object URL (ação serializável)', async () => {
    const { store } = setup()
    const result = await store.dispatch(loadContentImage({ owner: 'logo' }))
    expect(result.payload).toBe('blob:1')
  })

  it('resposta de outra loja não cria URL', async () => {
    const { store, contentGateway, objectUrls } = setup()
    contentGateway.respond('downloadLogo', () => {
      store.dispatch(tenantContextReset({ reason: 'switch' }))
      return contentOk(new Blob(['x']))
    })
    const result = await store.dispatch(loadContentImage({ owner: 'logo' }))
    expect(result.meta.requestStatus).toBe('rejected')
    expect(objectUrls.create).not.toHaveBeenCalled()
  })
})
