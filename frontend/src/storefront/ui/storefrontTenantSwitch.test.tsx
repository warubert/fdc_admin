// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  contentImage,
  contentOk,
  createFakeContentGateway,
  page,
  PAGE_ID,
  storeInformation,
  storeInformationView,
} from '../../content/application/testing/fakeContentGateway'
import { loadPage } from '../../content/application/pageThunks'
import { StoreInformationScreen } from '../../content/ui/StoreInformationScreen'
import { loadCollection } from '../application/collectionThunks'
import { loadHomepage } from '../application/homepageThunks'
import { loadDomains } from '../application/settingsThunks'
import {
  COLLECTION_ID,
  createFakeStorefrontGateway,
  domain,
  homepage,
  section,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import { ALL_STOREFRONT, renderStorefront, switchStore } from './testing/renderStorefront'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useParams: () => ({}),
  usePathname: () => '/vitrine/informacoes',
}))

afterEach(cleanup)

describe('troca de loja na vitrine', () => {
  it('descarta tudo, revoga a URL da imagem e ignora a resposta atrasada', async () => {
    const contentGateway = createFakeContentGateway()
    contentGateway.respond(
      'getStoreInformation',
      contentOk(storeInformationView({ draft: storeInformation({ logo: contentImage() }) })),
    )
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('getHomepage', storefrontOk(homepage({ draftSections: [section()] })))
    storefrontGateway.respond('listDomains', storefrontOk([domain()]))
    let created = 0
    const revoke = vi.fn()
    const { store } = await renderStorefront(<StoreInformationScreen />, {
      contentGateway,
      storefrontGateway,
      permissions: ALL_STOREFRONT,
      loadSettings: true,
      deps: { objectUrls: { create: () => `blob:${++created}`, revoke } },
    })
    await screen.findByRole('img')
    await act(async () => {
      await store.dispatch(loadPage({ id: PAGE_ID }))
      await store.dispatch(loadCollection({ id: COLLECTION_ID }))
      await store.dispatch(loadHomepage())
      await store.dispatch(loadDomains())
    })
    expect(store.getState().content.page.data).not.toBeNull()
    expect(store.getState().storefront.collection.data).not.toBeNull()
    expect(store.getState().storefront.settings.data).not.toBeNull()

    let answer: (value: unknown) => void = () => {}
    contentGateway.respond(
      'getPage',
      () =>
        new Promise((resolve) => {
          answer = resolve
        }),
    )
    const late = store.dispatch(loadPage({ id: PAGE_ID }))
    // A Loja Beta não tem logo: nada volta a criar URL.
    contentGateway.respond('getStoreInformation', contentOk(storeInformationView()))
    storefrontGateway.respond('getSettings', () => new Promise(() => {}))

    await switchStore(store)
    await act(async () => {
      answer(contentOk(page({ slug: 'atrasada' })))
      await late
    })

    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:1'))
    const { content, storefront } = store.getState()
    expect(content.page.data).toBeNull()
    expect(storefront.collection.data).toBeNull()
    expect(storefront.homepage.data).toBeNull()
    expect(storefront.settings.data).toBeNull()
    expect(storefront.domains.items).toEqual([])
    expect(content.information.data?.draft ?? null).toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
  })
})
