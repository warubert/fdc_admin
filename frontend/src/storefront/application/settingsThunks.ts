import { isAmbiguous } from '../../shared/application/gatewayThunk'
import type { Domain } from '../domain/domain'
import type { SettingsInput, StorefrontSettings } from '../domain/settings'
import { storefrontThunk } from './storefrontThunk'

export const loadStorefrontSettings = storefrontThunk<StorefrontSettings>(
  'storefront/loadSettings',
  (extra) => extra.storefrontGateway.getSettings(extra.requestScope.signal()),
)

export const saveStorefrontSettings = storefrontThunk<StorefrontSettings, SettingsInput>(
  'storefront/saveSettings',
  (extra, input) => extra.storefrontGateway.saveSettings(input),
)

export const loadDomains = storefrontThunk<Domain[]>('storefront/loadDomains', (extra) =>
  extra.storefrontGateway.listDomains(extra.requestScope.signal()),
)

/** Numa resposta ambígua a lista é relida antes de a tela voltar a oferecer o envio. */
export const registerDomain = storefrontThunk<Domain, { hostname: string }>(
  'storefront/registerDomain',
  async (extra, { hostname }, dispatch) => {
    const result = await extra.storefrontGateway.registerDomain(hostname)
    if (!result.ok && isAmbiguous(result.error)) {
      await dispatch(loadDomains())
    }
    return result
  },
)

export const removeDomain = storefrontThunk<void, { id: string }>(
  'storefront/removeDomain',
  (extra, { id }) => extra.storefrontGateway.removeDomain(id),
)
