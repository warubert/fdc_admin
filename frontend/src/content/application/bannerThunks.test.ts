import { describe, expect, it } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { makeStore } from '../../store/store'
import {
  banner,
  BANNER_ID,
  bannerWithImage,
  contentFail,
  contentOk,
  createFakeContentGateway,
} from './testing/fakeContentGateway'
import {
  createBanner,
  deleteBanner,
  loadBanner,
  loadBanners,
  publishBanner,
  removeBannerImage,
  saveBanner,
  scheduleBanner,
  unpublishBanner,
  uploadBannerImage,
} from './bannerThunks'

const id = BANNER_ID
const input = {
  placement: 'home_hero' as const,
  sortOrder: 0,
  title: 't',
  subtitle: null,
  targetUrl: null,
}

function setup() {
  const contentGateway = createFakeContentGateway()
  const store = makeStore({ gateway: createFakeIdentityGateway(), contentGateway })
  return { store, contentGateway, data: () => store.getState().content.banner.data }
}

describe('thunks de banners', () => {
  it('lê a lista com os filtros', async () => {
    const { store, contentGateway } = setup()
    contentGateway.respond('listBanners', contentOk([banner()]))
    await store.dispatch(loadBanners({ placement: 'home_secondary', page: 2 }))
    expect(contentGateway.calls.listBanners[0][0]).toEqual({
      status: undefined,
      placement: 'home_secondary',
      limit: 25,
      offset: 25,
    })
    expect(store.getState().content.banners.items).toEqual([banner()])
  })

  it('aplica as mutações e relê após enviar e remover a imagem', async () => {
    const { store, contentGateway, data } = setup()
    await store.dispatch(loadBanner({ id }))
    await store.dispatch(saveBanner({ id, input }))
    contentGateway.respond('getBanner', contentOk(bannerWithImage()))
    await store.dispatch(uploadBannerImage({ id, file: new Blob(['x']) }))
    expect(data()?.hasImage).toBe(true)
    await store.dispatch(publishBanner({ id }))
    expect(data()?.status).toBe('published')
    await store.dispatch(scheduleBanner({ id, schedule: { startsAt: 1, endsAt: null } }))
    expect(data()?.status).toBe('scheduled')
    await store.dispatch(unpublishBanner({ id }))
    expect(data()?.status).toBe('draft')
    contentGateway.respond('getBanner', contentOk(banner()))
    await store.dispatch(removeBannerImage({ id }))
    expect(data()?.hasImage).toBe(false)
    await store.dispatch(deleteBanner({ id }))
    expect(data()).toBeNull()
  })

  it('criação ambígua não é reenviada e a rejeição chega à tela', async () => {
    const { store, contentGateway } = setup()
    contentGateway.respond('createBanner', contentFail('unexpected'))
    const result = await store.dispatch(createBanner(input))
    expect(result.meta.requestStatus).toBe('rejected')
    expect(result.payload).toEqual({ kind: 'unexpected' })
    expect(contentGateway.calls.createBanner).toHaveLength(1)
    expect(contentGateway.calls.listBanners).toHaveLength(1)
  })
})
