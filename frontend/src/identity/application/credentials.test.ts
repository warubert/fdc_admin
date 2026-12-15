import { describe, expect, it } from 'vitest'
import { createCredentialStore, createRequestScope } from './credentials'

describe('createCredentialStore', () => {
  it('guarda, lê e limpa o token em memória', () => {
    const store = createCredentialStore()
    expect(store.get()).toBeNull()
    store.set('token-1')
    expect(store.get()).toBe('token-1')
    store.clear()
    expect(store.get()).toBeNull()
  })

  it('cria instâncias independentes', () => {
    const first = createCredentialStore()
    const second = createCredentialStore()
    first.set('token-1')
    expect(second.get()).toBeNull()
  })
})

describe('createRequestScope', () => {
  it('aborta o sinal atual e fornece um novo depois', () => {
    const scope = createRequestScope()
    const before = scope.signal()
    expect(scope.signal()).toBe(before)
    scope.abortAll()
    expect(before.aborted).toBe(true)
    const after = scope.signal()
    expect(after).not.toBe(before)
    expect(after.aborted).toBe(false)
  })
})
