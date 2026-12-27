import { describe, expect, it } from 'vitest'
import {
  canAddPhoto,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  movePhoto,
  makeMainPhoto,
  photoFileError,
  type VariantPhoto,
} from './variantPhoto'

const photo = (id: string, position: number): VariantPhoto => ({
  id,
  variantId: 'v1',
  contentType: 'image/jpeg',
  sizeBytes: 1000,
  position,
  createdAt: '2026-12-20T13:00:00Z',
})
const photos = [photo('a', 0), photo('b', 1), photo('c', 2)]

describe('photoFileError', () => {
  it.each([
    ['image/jpeg', 1000, null],
    ['image/png', MAX_PHOTO_BYTES, null],
    ['image/webp', 1, null],
    ['image/gif', 1000, 'unsupported_type'],
    ['', 1000, 'unsupported_type'],
    ['image/jpeg', MAX_PHOTO_BYTES + 1, 'too_large'],
    ['image/png', 0, 'empty'],
  ])('%s com %d bytes → %s', (type, size, error) => {
    expect(photoFileError({ type, size })).toBe(error)
  })

  it('limites do contrato', () => {
    expect(MAX_PHOTO_BYTES).toBe(5 * 1024 * 1024)
    expect(MAX_PHOTOS).toBe(20)
  })
})

describe('canAddPhoto', () => {
  it('até 20 fotos', () => {
    expect(canAddPhoto(19)).toBe(true)
    expect(canAddPhoto(20)).toBe(false)
  })
})

describe('reordenação (devolve todos os ids, uma vez cada)', () => {
  it('move uma posição para cima e para baixo', () => {
    expect(movePhoto(photos, 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(movePhoto(photos, 'b', 1)).toEqual(['a', 'c', 'b'])
  })

  it('nos extremos não muda a ordem', () => {
    expect(movePhoto(photos, 'a', -1)).toEqual(['a', 'b', 'c'])
    expect(movePhoto(photos, 'c', 1)).toEqual(['a', 'b', 'c'])
  })

  it('tornar principal leva a foto para o início', () => {
    expect(makeMainPhoto(photos, 'c')).toEqual(['c', 'a', 'b'])
  })

  it('respeita a posição, não a ordem recebida', () => {
    expect(movePhoto([photo('b', 1), photo('a', 0)], 'a', 1)).toEqual(['b', 'a'])
  })
})
