import { describe, expect, it } from 'vitest'
import { COMMON_ERRORS } from '../../catalog/infrastructure/catalogHttp'
import { contentFailure, guard, IMAGE_REASONS } from './contentHttp'

const MAP = { ...COMMON_ERRORS, 409: 'conflict', 413: 'validation', 422: 'validation' } as const
const known = new Set(['page_slug_taken', ...IMAGE_REASONS] as const)
const body = (code: string) => ({ error: { code, message: 'x' } })
const reply = (status: number, headers?: Record<string, string>) =>
  new Response(null, { status, headers })

describe('erros do gateway de conteúdo', () => {
  it('409 com código conhecido ganha motivo; desconhecido, só conflito', () => {
    expect(contentFailure(reply(409), MAP, body('page_slug_taken'), known)).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: 'page_slug_taken' },
    })
    expect(contentFailure(reply(409), MAP, body('outro'), known).error).toEqual({
      kind: 'conflict',
    })
  })

  it.each(['photo_too_large', 'unsupported_photo_type'])('422 %s é validação', (code) => {
    expect(contentFailure(reply(422), MAP, body(code), known).error).toEqual({
      kind: 'validation',
      reason: code,
    })
  })

  it('traduz 413, 422, 429 e status não documentado', () => {
    expect(contentFailure(reply(413), MAP).error).toEqual({ kind: 'validation' })
    expect(contentFailure(reply(422), MAP).error).toEqual({ kind: 'validation' })
    expect(contentFailure(reply(429, { 'Retry-After': '7' }), MAP).error).toEqual({
      kind: 'unavailable',
      retryAfterSeconds: 7,
    })
    expect(contentFailure(reply(500), MAP, body('page_slug_taken'), known).error).toEqual({
      kind: 'unexpected',
    })
  })

  it('TypeError é falha de rede; outra exceção, inesperada', async () => {
    const network = await guard(() => Promise.reject(new TypeError('offline')))
    expect(network).toEqual({ ok: false, error: { kind: 'network' } })
    const other = await guard(() => Promise.reject(new Error('x')))
    expect(other).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })
})
