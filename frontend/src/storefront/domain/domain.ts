// Domínios próprios (ADR-028). Sem dependência de React, Next, Redux ou HTTP.
export interface Domain {
  readonly id: string
  readonly hostname: string
  readonly status: 'pending' | 'verified'
  readonly createdAt: number
}

export const MAX_DOMAINS = 5

export type HostnameCheck =
  'ok' | 'required' | 'has_scheme_path_or_port' | 'ip_or_localhost' | 'wildcard' | 'invalid'

export const normalizeHostname = (text: string): string => text.trim().toLowerCase()

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/

/** Conferência de formato antes do envio; o servidor é a autoridade. */
export function validateHostname(text: string): HostnameCheck {
  const hostname = normalizeHostname(text)
  if (!hostname) return 'required'
  // IPv6 tem ao menos dois ":"; um só é porta.
  if (hostname.startsWith('[') || hostname.split(':').length > 2) return 'ip_or_localhost'
  if (/[/:?#]/.test(hostname)) return 'has_scheme_path_or_port'
  if (hostname.includes('*')) return 'wildcard'
  if (/^[\d.]+$/.test(hostname) || /(^|\.)localhost$/.test(hostname)) return 'ip_or_localhost'
  const labels = hostname.split('.')
  if (hostname.length < 4 || hostname.length > 253 || labels.length < 2) return 'invalid'
  return labels.every((label) => LABEL.test(label)) ? 'ok' : 'invalid'
}
