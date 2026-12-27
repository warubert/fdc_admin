import { describe, expect, it } from 'vitest'
import { photoKey, type EntityPhoto } from './entityPhoto'

const photo: EntityPhoto = {
  contentType: 'image/png',
  sizeBytes: 2048,
  updatedAt: '2026-12-27T12:00:00Z',
}

describe('photoKey', () => {
  it('é nula sem foto', () => {
    expect(photoKey('m-1', null)).toBeNull()
  })

  it('muda quando a foto é trocada', () => {
    const before = photoKey('m-1', photo)
    const after = photoKey('m-1', { ...photo, updatedAt: '2026-12-27T13:00:00Z' })
    expect(before).not.toBeNull()
    expect(after).not.toBe(before)
  })

  it('distingue donos diferentes com a mesma foto', () => {
    expect(photoKey('m-1', photo)).not.toBe(photoKey('m-2', photo))
  })
})
