import { describe, expect, it } from 'vitest'
import { createFakeIdentityGateway } from '../../identity/application/testing/fakeIdentityGateway'
import { makeStore } from '../../store/store'
import {
  loadDomains,
  loadStorefrontSettings,
  registerDomain,
  removeDomain,
  saveStorefrontSettings,
} from './settingsThunks'
import {
  createFakeStorefrontGateway,
  domain,
  settings,
  storefrontFail,
  storefrontOk,
} from './testing/fakeStorefrontGateway'

function setup() {
  const storefrontGateway = createFakeStorefrontGateway()
  const store = makeStore({ gateway: createFakeIdentityGateway(), storefrontGateway })
  const hosts = () => store.getState().storefront.domains.items.map((item) => item.hostname)
  return { store, storefrontGateway, hosts }
}

describe('thunks de configurações e domínios', () => {
  it('salvar troca as configurações', async () => {
    const { store, storefrontGateway } = setup()
    await store.dispatch(loadStorefrontSettings())
    storefrontGateway.respond('saveSettings', storefrontOk(settings({ isOpen: true })))
    await store.dispatch(saveStorefrontSettings({ isOpen: true, timezone: 'America/Sao_Paulo' }))
    expect(store.getState().storefront.settings.data?.isOpen).toBe(true)
  })

  it('carrega, acrescenta e remove domínios', async () => {
    const { store, storefrontGateway, hosts } = setup()
    storefrontGateway.respond('listDomains', storefrontOk([domain({ id: 'a', hostname: 'a.com' })]))
    await store.dispatch(loadDomains())
    storefrontGateway.respond(
      'registerDomain',
      storefrontOk(domain({ id: 'b', hostname: 'b.com' })),
    )
    await store.dispatch(registerDomain({ hostname: 'b.com' }))
    expect(hosts()).toEqual(['a.com', 'b.com'])
    await store.dispatch(removeDomain({ id: 'a' }))
    expect(hosts()).toEqual(['b.com'])
    expect(storefrontGateway.calls.removeDomain[0]).toEqual(['a'])
  })

  it('cadastro ambíguo relê a lista sem reenviar', async () => {
    const { store, storefrontGateway } = setup()
    storefrontGateway.respond('registerDomain', storefrontFail('network'))
    await store.dispatch(registerDomain({ hostname: 'b.com' }))
    expect(storefrontGateway.calls.registerDomain).toHaveLength(1)
    expect(storefrontGateway.calls.listDomains).toHaveLength(1)
  })
})
