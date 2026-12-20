import { describe, expect, it } from 'vitest'
import { nextVersionIntent, type VersionIntent } from './versionIntent'

const request = { variantId: 'v1', sourceVersionId: null, notes: null }
let count = 0
const newKey = () => `chave-${(count += 1)}`

describe('nextVersionIntent', () => {
  it('sem intenção anterior, gera chave', () => {
    count = 0
    expect(nextVersionIntent(null, request, newKey)).toEqual({ key: 'chave-1', request })
  })

  it('mesmo pedido reutiliza a intenção', () => {
    count = 0
    const first = nextVersionIntent(null, request, newKey)
    expect(nextVersionIntent(first, { ...request }, newKey)).toBe(first)
    expect(count).toBe(1)
  })

  it.each([
    ['variantId', { variantId: 'v2' }],
    ['sourceVersionId', { sourceVersionId: 's1' }],
    ['notes', { notes: 'Outra' }],
  ])('mudar %s gera chave nova', (_name, change) => {
    count = 0
    const first: VersionIntent = nextVersionIntent(null, request, newKey)
    const next = nextVersionIntent(first, { ...request, ...change }, newKey)
    expect(next.key).not.toBe(first.key)
    expect(next.request).toEqual({ ...request, ...change })
  })
})
