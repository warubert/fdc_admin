import { describe, expect, it } from 'vitest'
import { page, publishedPage } from '../application/testing/fakeContentGateway'
import {
  emptyPageDraft,
  hasUnpublishedPageChanges,
  isSlugLocked,
  pageDraftFrom,
  toPageInput,
  validatePageDraft,
  type PageDraft,
} from './page'

const valid: PageDraft = {
  slug: 'trocas',
  title: 'T',
  body: 'B',
  seoTitle: '',
  seoDescription: '',
  showInMenu: true,
}
const long = (size: number) => 'a'.repeat(size)

describe('página', () => {
  it('aceita o rascunho válido e começa vazia', () => {
    expect(validatePageDraft(valid)).toEqual({})
    expect(emptyPageDraft()).toEqual({
      slug: '',
      title: '',
      body: '',
      seoTitle: '',
      seoDescription: '',
      showInMenu: false,
    })
    expect(pageDraftFrom(page()).slug).toBe('trocas')
  })

  it.each([
    ['slug', '', 'Informe o endereço.'],
    ['slug', 'Com Espaço', 'Use letras minúsculas, números e hífens.'],
    ['slug', long(81), 'Use no máximo 80 caracteres.'],
    ['title', ' ', 'Informe o título.'],
    ['title', long(121), 'Use no máximo 120 caracteres.'],
    ['body', '', 'Informe o conteúdo.'],
    ['body', long(20_001), 'Use no máximo 20000 caracteres.'],
    ['seoTitle', long(71), 'Use no máximo 70 caracteres.'],
    ['seoDescription', long(161), 'Use no máximo 160 caracteres.'],
  ] as const)('recusa %s', (field, value, message) => {
    expect(validatePageDraft({ ...valid, [field]: value })).toEqual({ [field]: message })
  })

  it('monta a entrada aparada', () => {
    expect(toPageInput({ ...valid, title: ' T ', seoTitle: ' ' })).toEqual({
      slug: 'trocas',
      title: 'T',
      body: 'B',
      seo: { title: null, description: null },
      showInMenu: true,
    })
  })

  it('bloqueia o endereço fora de rascunho', () => {
    expect(isSlugLocked(page())).toBe(false)
    expect(isSlugLocked(publishedPage())).toBe(true)
    expect(isSlugLocked(page({ status: 'scheduled' }))).toBe(true)
  })

  it('detecta alterações não publicadas', () => {
    expect(hasUnpublishedPageChanges(page())).toBe(true)
    expect(hasUnpublishedPageChanges(publishedPage())).toBe(false)
    expect(
      hasUnpublishedPageChanges(publishedPage({ draft: { ...page().draft, body: 'novo' } })),
    ).toBe(true)
    expect(
      hasUnpublishedPageChanges(publishedPage({ draft: { ...page().draft, showInMenu: true } })),
    ).toBe(true)
  })
})
