import type { StoreInformationDraft } from '../domain/storeInformation'

export interface FieldSpec {
  key: keyof StoreInformationDraft
  label: string
  limit?: number
  multiline?: boolean
}

export const INFORMATION_FIELDS: readonly { title?: string; fields: readonly FieldSpec[] }[] = [
  {
    fields: [
      { key: 'displayName', label: 'Nome de exibição', limit: 120 },
      { key: 'description', label: 'Descrição', limit: 500, multiline: true },
      { key: 'contactEmail', label: 'E-mail de contato' },
      { key: 'contactPhone', label: 'Telefone de contato' },
    ],
  },
  {
    title: 'Dados da empresa',
    fields: [
      { key: 'legalName', label: 'Razão social', limit: 200 },
      { key: 'cnpj', label: 'CNPJ' },
    ],
  },
  {
    title: 'Endereço',
    fields: [
      { key: 'street', label: 'Rua' },
      { key: 'number', label: 'Número' },
      { key: 'complement', label: 'Complemento' },
      { key: 'district', label: 'Bairro' },
      { key: 'city', label: 'Cidade' },
      { key: 'state', label: 'UF' },
      { key: 'postalCode', label: 'CEP' },
    ],
  },
  {
    title: 'Redes sociais',
    fields: [
      { key: 'instagramUrl', label: 'Instagram' },
      { key: 'facebookUrl', label: 'Facebook' },
      { key: 'tiktokUrl', label: 'TikTok' },
      { key: 'whatsappUrl', label: 'WhatsApp' },
      { key: 'youtubeUrl', label: 'YouTube' },
    ],
  },
  {
    title: 'SEO',
    fields: [
      { key: 'seoTitle', label: 'Título para buscadores', limit: 70 },
      { key: 'seoDescription', label: 'Descrição para buscadores', limit: 160 },
    ],
  },
]
