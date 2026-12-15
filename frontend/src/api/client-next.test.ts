import { afterEach, describe, expect, it, vi } from 'vitest'
import { createNextApiClients } from './client'

afterEach(() => vi.unstubAllEnvs())

describe('Next API configuration', () => {
  it('uses the public API origin without duplicating the route prefix', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test/')
    let request: Request | undefined
    const fetcher: typeof fetch = async (input) => {
      request = input as Request
      return Response.json({ access_token: 'token', token_type: 'Bearer', expires_at: 123 })
    }
    const client = createNextApiClients(fetcher)
    await client.identity.POST('/api/v1/auth/login', {
      body: { email: 'admin@example.test', password: 'test-password' },
    })
    expect(request?.url).toBe('https://api.example.test/api/v1/auth/login')
  })
})
