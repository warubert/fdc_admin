import { describe, expect, it, vi } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { tenantContextReset } from '../../identity/state/events'
import { makeStore } from '../../store/store'
import {
  contentFail,
  contentOk,
  createFakeContentGateway,
  storeInformation,
  storeInformationView,
} from './testing/fakeContentGateway'
import {
  loadStoreInformation,
  publishStoreInformation,
  removeLogo,
  saveStoreInformation,
  uploadLogo,
} from './storeInformationThunks'

const view = storeInformationView({ draft: storeInformation() })

function setup() {
  const contentGateway = createFakeContentGateway()
  contentGateway.respond('getStoreInformation', contentOk(view))
  contentGateway.respond('saveStoreInformation', contentOk(view))
  contentGateway.respond('publishStoreInformation', contentOk(view))
  const identity = createFakeIdentityGateway()
  const store = makeStore({ gateway: identity, contentGateway })
  const data = () => store.getState().content.information.data
  return { store, contentGateway, identity, data }
}

describe('thunks das informações', () => {
  it('lê, salva e publica aplicando a visão devolvida', async () => {
    const { store, data, contentGateway } = setup()
    await store.dispatch(loadStoreInformation())
    expect(data()).toEqual(view)
    const saved = storeInformationView({ draft: storeInformation({ displayName: 'Nova' }) })
    contentGateway.respond('saveStoreInformation', contentOk(saved))
    await store.dispatch(saveStoreInformation(storeInformation()))
    expect(data()).toEqual(saved)
    await store.dispatch(publishStoreInformation())
    expect(data()).toEqual(view)
  })

  it('relê as informações após enviar o logo', async () => {
    const { store, contentGateway, data } = setup()
    await store.dispatch(uploadLogo(new Blob(['x'])))
    expect(contentGateway.calls.getStoreInformation).toHaveLength(1)
    expect(data()).toEqual(view)
  })

  it('não relê quando o envio falha', async () => {
    const { store, contentGateway } = setup()
    contentGateway.respond('uploadLogo', contentFail('validation'))
    const result = await store.dispatch(uploadLogo(new Blob(['x'])))
    expect(result.meta.requestStatus).toBe('rejected')
    expect(contentGateway.calls.getStoreInformation).toHaveLength(0)
  })

  it('logo já ausente conta como removido', async () => {
    const { store, contentGateway, data } = setup()
    contentGateway.respond('removeLogo', contentFail('not_found'))
    const result = await store.dispatch(removeLogo())
    expect(result.meta.requestStatus).toBe('fulfilled')
    expect(data()).toEqual(view)
  })

  it('descarta a resposta de outra loja e recarrega permissões no 403', async () => {
    const { store, contentGateway, data, identity } = setup()
    let release = () => {}
    contentGateway.respond(
      'getStoreInformation',
      () => new Promise((resolve) => (release = () => resolve(contentOk(view)))),
    )
    const pending = store.dispatch(loadStoreInformation())
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    release()
    await pending
    expect(data()).toBeNull()
    contentGateway.respond('publishStoreInformation', contentFail('forbidden'))
    await store.dispatch(login({ email: 'pessoa@example.test', password: 'senha-de-teste' }))
    await vi.waitFor(() => expect(store.getState().identity.identity).not.toBeNull())
    const before = identity.calls.getIdentity.length
    await store.dispatch(publishStoreInformation())
    expect(identity.calls.getIdentity.length).toBeGreaterThan(before)
  })
})
