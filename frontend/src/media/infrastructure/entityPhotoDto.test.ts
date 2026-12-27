import { describe, expect, it } from 'vitest'
import { toEntityPhoto, toPhotoField } from './entityPhotoDto'

const dto = { content_type: 'image/webp', size_bytes: 4096, updated_at: '2026-12-27T12:00:00Z' }
const photo = { contentType: 'image/webp', sizeBytes: 4096, updatedAt: '2026-12-27T12:00:00Z' }

describe('toEntityPhoto', () => {
  it('traduz os metadados', () => {
    expect(toEntityPhoto(dto)).toEqual(photo)
  })

  it.each([
    ['tipo desconhecido', { content_type: 'image/gif' }],
    ['tamanho zero', { size_bytes: 0 }],
    ['tamanho acima de 5 MiB', { size_bytes: 5 * 1024 * 1024 + 1 }],
    ['tamanho fracionário', { size_bytes: 1.5 }],
    ['data inválida', { updated_at: 'ontem' }],
  ])('%s → null', (_name, change) => {
    expect(toEntityPhoto({ ...dto, ...change })).toBeNull()
  })
})

describe('toPhotoField', () => {
  it('null é "sem foto"', () => {
    expect(toPhotoField(null)).toBeNull()
  })

  it('metadados válidos viram a foto', () => {
    expect(toPhotoField(dto)).toEqual(photo)
  })

  it.each([
    ['ausente', undefined],
    ['texto', 'foto.png'],
    ['inválido', { ...dto, size_bytes: -1 }],
  ])('%s → undefined', (_name, value) => {
    expect(toPhotoField(value)).toBeUndefined()
  })
})
