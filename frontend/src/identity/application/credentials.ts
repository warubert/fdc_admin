import type { CredentialStore, RequestScope } from './ports'

export function createCredentialStore(): CredentialStore {
  let token: string | null = null
  return {
    get: () => token,
    set: (value) => {
      token = value
    },
    clear: () => {
      token = null
    },
  }
}

export function createRequestScope(): RequestScope {
  let controller = new AbortController()
  return {
    signal: () => controller.signal,
    abortAll: () => {
      controller.abort()
      controller = new AbortController()
    },
  }
}
