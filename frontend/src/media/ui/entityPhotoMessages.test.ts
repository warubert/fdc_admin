import { describe, expect, it } from 'vitest'
import { entityPhotoRemoveMessage, entityPhotoUploadMessage } from './entityPhotoMessages'

describe('entityPhotoUploadMessage', () => {
  it.each([
    [{ kind: 'validation', reason: 'unsupported_photo_type' }, /JPEG, PNG ou WebP/],
    [{ kind: 'validation', reason: 'photo_too_large' }, /5 MiB/],
    [{ kind: 'validation' }, /recusou o arquivo/],
    [{ kind: 'forbidden' }, /permissão/],
    [{ kind: 'network' }, /confirmar se a foto foi salva/],
  ] as const)('%o', (error, text) => {
    expect(entityPhotoUploadMessage(error, 'product')).toMatch(text)
  })

  it('404 cita o dono', () => {
    expect(entityPhotoUploadMessage({ kind: 'not_found' }, 'product')).toMatch(/produto/)
    expect(entityPhotoUploadMessage({ kind: 'not_found' }, 'material')).toMatch(/material/)
  })
})

describe('entityPhotoRemoveMessage', () => {
  it('404: a foto já não existia', () => {
    expect(entityPhotoRemoveMessage({ kind: 'not_found' })).toMatch(/já não existia/)
  })

  it('incerteza pede conferência', () => {
    expect(entityPhotoRemoveMessage({ kind: 'unexpected' })).toMatch(/confirmar se a foto/)
  })
})
