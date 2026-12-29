import { describe, expect, it } from 'vitest'
import { collection } from '../application/testing/fakeStorefrontGateway'
import {
  canAddProduct,
  collectionDraftFrom,
  emptyCollectionDraft,
  isCollectionSlugLocked,
  toCollectionInput,
  validateCollectionDraft,
  type CollectionDraft,
} from './collection'

const valid: CollectionDraft = { name: 'Verão', slug: 'verao', description: '' }
const long = (size: number) => 'a'.repeat(size)

describe('coleção', () => {
  it('rascunho vazio, cópia e validação', () => {
    expect(emptyCollectionDraft()).toEqual({ name: '', slug: '', description: '' })
    expect(collectionDraftFrom(collection())).toEqual(valid)
    expect(validateCollectionDraft(valid)).toEqual({})
  })

  it.each([
    ['name', ' ', 'Informe o nome.'],
    ['name', long(121), 'Use no máximo 120 caracteres.'],
    ['slug', '', 'Informe o endereço.'],
    ['slug', 'A B', 'Use letras minúsculas, números e hífens.'],
    ['slug', long(81), 'Use no máximo 80 caracteres.'],
    ['description', long(501), 'Use no máximo 500 caracteres.'],
  ] as const)('recusa %s', (field, value, message) => {
    expect(validateCollectionDraft({ ...valid, [field]: value })).toEqual({ [field]: message })
  })

  it('monta a entrada', () => {
    expect(toCollectionInput({ ...valid, name: ' Verão ', description: ' ' })).toEqual({
      name: 'Verão',
      slug: 'verao',
      description: null,
    })
  })

  it('bloqueia o endereço publicado e limita a 200 produtos', () => {
    expect(isCollectionSlugLocked(collection())).toBe(false)
    expect(isCollectionSlugLocked(collection({ status: 'published' }))).toBe(true)
    const ids = (size: number) => Array.from({ length: size }, (_, index) => String(index))
    expect(canAddProduct(collection({ productIds: ids(199) }))).toBe(true)
    expect(canAddProduct(collection({ productIds: ids(200) }))).toBe(false)
  })
})
