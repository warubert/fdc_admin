import { describe, expect, it } from 'vitest'
import { homepage, section } from '../application/testing/fakeStorefrontGateway'
import {
  emptySectionDraft,
  hasUnpublishedHomepageChanges,
  MAX_SECTIONS,
  sectionDraftFrom,
  toSectionInput,
  validateSectionDraft,
  type SectionDraft,
} from './homepage'

const draft = (overrides: Partial<SectionDraft>): SectionDraft => ({
  ...emptySectionDraft(),
  ...overrides,
})
const ids = (size: number) => Array.from({ length: size }, (_, index) => `p${index}`)
const long = (size: number) => 'a'.repeat(size)

describe('seções', () => {
  it('limite de 30 e rascunho inicial', () => {
    expect(MAX_SECTIONS).toBe(30)
    expect(emptySectionDraft().kind).toBe('hero_banners')
    expect(sectionDraftFrom(section())).toMatchObject({ kind: 'text', body: 'Olá' })
  })

  it.each([
    [{ kind: 'featured_collection' }, { collectionId: 'Escolha uma coleção.' }],
    [{ kind: 'featured_products' }, { productIds: 'Escolha de 1 a 24 produtos.' }],
    [
      { kind: 'featured_products', productIds: ids(25) },
      { productIds: 'Escolha de 1 a 24 produtos.' },
    ],
    [
      { kind: 'featured_products', productIds: ['a', 'a'] },
      { productIds: 'Escolha de 1 a 24 produtos.' },
    ],
    [{ kind: 'text' }, { body: 'Escreva o texto.' }],
    [{ kind: 'text', body: long(20_001) }, { body: 'Use no máximo 20000 caracteres.' }],
    [{ kind: 'text', body: 'x', title: long(121) }, { title: 'Use no máximo 120 caracteres.' }],
    [{ kind: 'hero_banners' }, {}],
  ] as const)('valida %#', (overrides, errors) => {
    expect(validateSectionDraft(draft(overrides as Partial<SectionDraft>))).toEqual(errors)
  })

  it('monta a entrada só com os campos do tipo', () => {
    expect(toSectionInput(draft({ kind: 'hero_banners', body: 'x' }))).toEqual({
      kind: 'hero_banners',
      bannerPlacement: 'home_hero',
    })
    expect(toSectionInput(draft({ kind: 'featured_collection', collectionId: 'c' }))).toEqual({
      kind: 'featured_collection',
      collectionId: 'c',
      title: null,
    })
    expect(toSectionInput(draft({ kind: 'text', title: ' T ', body: 'b' }))).toEqual({
      kind: 'text',
      title: 'T',
      body: 'b',
    })
  })

  it('compara por tipo e conteúdo, ignorando id e posição', () => {
    const published = section({ id: 'outro', position: 9 })
    expect(
      hasUnpublishedHomepageChanges(
        homepage({
          status: 'published',
          draftSections: [section()],
          publishedSections: [published],
        }),
      ),
    ).toBe(false)
    expect(
      hasUnpublishedHomepageChanges(
        homepage({ status: 'published', draftSections: [], publishedSections: [published] }),
      ),
    ).toBe(true)
    expect(
      hasUnpublishedHomepageChanges(
        homepage({ draftSections: [section()], publishedSections: [published] }),
      ),
    ).toBe(true)
    expect(hasUnpublishedHomepageChanges(homepage())).toBe(false)
  })
})
