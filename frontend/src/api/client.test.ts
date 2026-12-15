import { describe, expect, it } from 'vitest'
import { createApiClients } from './client'

describe('API clients', () => {
  it('uses the configured base URL and typed login contract', async () => {
    let request: Request | undefined
    const fetcher: typeof fetch = async (input) => {
      request = input as Request
      return Response.json({ access_token: 'test-token', token_type: 'Bearer', expires_at: 123 })
    }
    const clients = createApiClients('http://localhost:3000/', fetcher)
    const result = await clients.identity.POST('/api/v1/auth/login', {
      body: { email: 'admin@example.test', password: 'test-password' },
    })

    expect(request?.url).toBe('http://localhost:3000/api/v1/auth/login')
    expect(request?.method).toBe('POST')
    expect(await request?.json()).toEqual({
      email: 'admin@example.test',
      password: 'test-password',
    })
    expect(result.data?.token_type).toBe('Bearer')
  })

  it('preserves API errors and caller-supplied authorization', async () => {
    let request: Request | undefined
    const fetcher: typeof fetch = async (input) => {
      request = input as Request
      return Response.json(
        { error: { code: 'unauthorized', message: 'Unauthorized' } },
        { status: 401 },
      )
    }
    const clients = createApiClients('http://localhost:3000', fetcher)
    const result = await clients.identity.GET('/api/v1/identity', {
      headers: { Authorization: 'Bearer test-token' },
    })

    expect(request?.headers.get('Authorization')).toBe('Bearer test-token')
    expect(result.response.status).toBe(401)
    expect(result.error?.error.code).toBe('unauthorized')
  })

  it('sends the required idempotency key for stock movements', async () => {
    let request: Request | undefined
    const fetcher: typeof fetch = async (input) => {
      request = input as Request
      return Response.json({}, { status: 201 })
    }
    const clients = createApiClients('http://localhost:3000', fetcher)
    const key = 'b1b66b00-4bdb-40d1-a0d4-8dd13b962cdf'
    await clients.inventory.POST('/api/v1/admin/inventory/variants/{variant_id}/movements', {
      params: { path: { variant_id: 'variant-id' }, header: { 'Idempotency-Key': key } },
      body: { movement_type: 'inbound', quantity: 3, reason: 'opening_stock' },
    })

    expect(request?.url).toBe(
      'http://localhost:3000/api/v1/admin/inventory/variants/variant-id/movements',
    )
    expect(request?.headers.get('Idempotency-Key')).toBe(key)
    expect(await request?.json()).toEqual({
      movement_type: 'inbound',
      quantity: 3,
      reason: 'opening_stock',
    })
  })
})
