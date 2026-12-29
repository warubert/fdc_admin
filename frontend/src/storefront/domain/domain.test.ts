import { describe, expect, it } from 'vitest'
import { MAX_DOMAINS, normalizeHostname, validateHostname } from './domain'

describe('validateHostname', () => {
  it.each([
    ['loja.exemplo.com.br', 'ok'],
    ['  Loja.Exemplo.COM.br ', 'ok'],
    ['a.io', 'ok'],
    ['', 'required'],
    ['   ', 'required'],
    ['https://loja.com', 'has_scheme_path_or_port'],
    ['loja.com/produtos', 'has_scheme_path_or_port'],
    ['loja.com:8080', 'has_scheme_path_or_port'],
    ['loja.com?x=1', 'has_scheme_path_or_port'],
    ['192.168.0.1', 'ip_or_localhost'],
    ['::1', 'ip_or_localhost'],
    ['[2001:db8::1]', 'ip_or_localhost'],
    ['localhost', 'ip_or_localhost'],
    ['loja.localhost', 'ip_or_localhost'],
    ['*.exemplo.com', 'wildcard'],
    ['loja', 'invalid'],
    ['loja..com', 'invalid'],
    ['loja_x.com', 'invalid'],
    ['loja .com', 'invalid'],
    ['a.b', 'invalid'],
    [`${'a'.repeat(250)}.com`, 'invalid'],
  ])('%j → %s', (text, expected) => {
    expect(validateHostname(text)).toBe(expected)
  })

  it('normaliza e limita a 5', () => {
    expect(normalizeHostname(' Loja.COM ')).toBe('loja.com')
    expect(MAX_DOMAINS).toBe(5)
  })
})
