// Informações da loja (data-model.md). Sem dependência de React, Next, Redux ou HTTP.
import { formatCnpj, isValidCnpj, normalizeCnpj } from './cnpj'
import type { ContentImage, Seo } from './publication'
import { targetUrlError } from './targetUrl'

export interface Address {
  readonly street: string | null
  readonly number: string | null
  readonly complement: string | null
  readonly district: string | null
  readonly city: string | null
  readonly state: string | null
  readonly postalCode: string | null
}

export interface SocialLinks {
  readonly instagramUrl: string | null
  readonly facebookUrl: string | null
  readonly tiktokUrl: string | null
  readonly whatsappUrl: string | null
  readonly youtubeUrl: string | null
}

/** Faixa de aviso da loja (ADR-038). */
export interface Announcement {
  readonly text: string
  readonly targetUrl: string | null
}

export interface StoreInformation {
  readonly displayName: string
  readonly description: string | null
  /** Razão social. */
  readonly legalName: string | null
  /** 14 posições, sem pontuação. */
  readonly cnpj: string | null
  readonly contactEmail: string | null
  readonly contactPhone: string | null
  readonly address: Address | null
  readonly socialLinks: SocialLinks
  readonly seo: Seo
  /** `null`: a loja não mostra a faixa. */
  readonly announcement: Announcement | null
  readonly logo: ContentImage | null
}

export type StoreInformationInput = Omit<StoreInformation, 'logo'>

export interface StoreInformationView {
  readonly draft: StoreInformation | null
  readonly published: StoreInformation | null
  readonly publishedAt: number | null
  readonly publishedByUserId: string | null
}

/** Campos do formulário, todos como texto. */
export interface StoreInformationDraft {
  displayName: string
  description: string
  announcementText: string
  announcementUrl: string
  legalName: string
  cnpj: string
  contactEmail: string
  contactPhone: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
  postalCode: string
  instagramUrl: string
  facebookUrl: string
  tiktokUrl: string
  whatsappUrl: string
  youtubeUrl: string
  seoTitle: string
  seoDescription: string
}

export type StoreInformationErrors = Partial<Record<keyof StoreInformationDraft, string>>

export const emptyDraft = (): StoreInformationDraft => ({
  displayName: '',
  description: '',
  announcementText: '',
  announcementUrl: '',
  legalName: '',
  cnpj: '',
  contactEmail: '',
  contactPhone: '',
  street: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  state: '',
  postalCode: '',
  instagramUrl: '',
  facebookUrl: '',
  tiktokUrl: '',
  whatsappUrl: '',
  youtubeUrl: '',
  seoTitle: '',
  seoDescription: '',
})

export function draftFrom(info: StoreInformation | null): StoreInformationDraft {
  const draft = emptyDraft()
  if (!info) return draft
  const source: Record<string, string | null | undefined> = {
    ...info.address,
    ...info.socialLinks,
    displayName: info.displayName,
    description: info.description,
    announcementText: info.announcement?.text,
    announcementUrl: info.announcement?.targetUrl,
    legalName: info.legalName,
    cnpj: info.cnpj && formatCnpj(info.cnpj),
    contactEmail: info.contactEmail,
    contactPhone: info.contactPhone,
    seoTitle: info.seo.title,
    seoDescription: info.seo.description,
  }
  for (const key of Object.keys(draft) as (keyof StoreInformationDraft)[]) {
    draft[key] = source[key] ?? ''
  }
  return draft
}

const LIMITS: Partial<Record<keyof StoreInformationDraft, number>> = {
  displayName: 120,
  description: 500,
  announcementText: 120,
  legalName: 200,
  contactEmail: 254,
  street: 120,
  number: 120,
  complement: 120,
  district: 120,
  city: 120,
  instagramUrl: 2048,
  facebookUrl: 2048,
  tiktokUrl: 2048,
  whatsappUrl: 2048,
  youtubeUrl: 2048,
  seoTitle: 70,
  seoDescription: 160,
}

const LINKS = ['instagramUrl', 'facebookUrl', 'tiktokUrl', 'whatsappUrl', 'youtubeUrl'] as const

export function validateStoreInformationDraft(
  draft: StoreInformationDraft,
): StoreInformationErrors {
  const errors: StoreInformationErrors = {}
  const value = (key: keyof StoreInformationDraft) => draft[key].trim()

  for (const [key, limit] of Object.entries(LIMITS) as [keyof StoreInformationDraft, number][]) {
    if (value(key).length > limit) errors[key] = `Use no máximo ${limit} caracteres.`
  }
  if (!value('displayName')) errors.displayName = 'Informe o nome de exibição.'
  // O servidor recusa caracteres de controle, como a tabulação de um texto colado.
  if (/\p{Cc}/u.test(value('announcementText'))) {
    errors.announcementText ??= 'Use só texto, em uma linha.'
  }
  if (value('announcementUrl') && !value('announcementText')) {
    errors.announcementText = 'Informe o texto da faixa ou apague o link.'
  }
  const target = targetUrlError(draft.announcementUrl)
  if (target) errors.announcementUrl = target
  if (value('cnpj') && !isValidCnpj(value('cnpj'))) errors.cnpj = 'CNPJ inválido.'
  if (value('contactEmail') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value('contactEmail'))) {
    errors.contactEmail ??= 'E-mail inválido.'
  }
  if (value('contactPhone') && !/^[0-9 +()-]{8,20}$/.test(value('contactPhone'))) {
    errors.contactPhone = 'Telefone inválido.'
  }
  if (value('state') && !/^[A-Za-z]{2}$/.test(value('state'))) {
    errors.state = 'Informe a UF com 2 letras.'
  } else if (value('city') && !value('state')) {
    errors.state = 'Informe a UF junto com a cidade.'
  }
  if (value('postalCode') && !/^[0-9]{5}-?[0-9]{3}$/.test(value('postalCode'))) {
    errors.postalCode = 'CEP inválido.'
  }
  for (const key of LINKS) {
    if (value(key) && !value(key).startsWith('https://')) {
      errors[key] = 'O link deve começar com https://.'
    }
  }
  return errors
}

/** Corpo completo do `PUT`: textos aparados, vazio → `null`, sem logo. */
export function toStoreInformationInput(draft: StoreInformationDraft): StoreInformationInput {
  const value = (key: keyof StoreInformationDraft) => draft[key].trim() || null
  const address: Address = {
    street: value('street'),
    number: value('number'),
    complement: value('complement'),
    district: value('district'),
    city: value('city'),
    state: value('state')?.toUpperCase() ?? null,
    postalCode: value('postalCode'),
  }
  const announcementText = value('announcementText')
  return {
    displayName: draft.displayName.trim(),
    description: value('description'),
    legalName: value('legalName'),
    cnpj: normalizeCnpj(draft.cnpj) || null,
    contactEmail: value('contactEmail'),
    contactPhone: value('contactPhone'),
    address: Object.values(address).some(Boolean) ? address : null,
    socialLinks: {
      instagramUrl: value('instagramUrl'),
      facebookUrl: value('facebookUrl'),
      tiktokUrl: value('tiktokUrl'),
      whatsappUrl: value('whatsappUrl'),
      youtubeUrl: value('youtubeUrl'),
    },
    seo: { title: value('seoTitle'), description: value('seoDescription') },
    announcement: announcementText
      ? { text: announcementText, targetUrl: value('announcementUrl') }
      : null,
  }
}
