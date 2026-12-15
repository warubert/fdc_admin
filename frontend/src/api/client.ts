import createClient from 'openapi-fetch'
import type { paths as CatalogPaths } from './generated/catalog'
import type { paths as IdentityPaths } from './generated/identity'
import type { paths as InventoryPaths } from './generated/inventory'

export function createApiClients(baseUrl: string, fetcher?: typeof fetch) {
  const options = { baseUrl: baseUrl.replace(/\/+$/, ''), ...(fetcher ? { fetch: fetcher } : {}) }

  return {
    identity: createClient<IdentityPaths>(options),
    catalog: createClient<CatalogPaths>(options),
    inventory: createClient<InventoryPaths>(options),
  }
}

export function createNextApiClients(fetcher?: typeof fetch) {
  return createApiClients(process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:3000', fetcher)
}

export const api = createNextApiClients()
