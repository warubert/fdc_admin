import { describe, expect, it } from 'vitest'
import { checkImageFile, MAX_IMAGE_BYTES } from './imageFile'

describe('checkImageFile', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('aceita %s até 5 MiB', (type) => {
    expect(MAX_IMAGE_BYTES).toBe(5_242_880)
    expect(checkImageFile({ type, size: 5_242_880 })).toBe('ok')
  })

  it.each(['image/gif', 'text/plain', ''])('recusa o tipo "%s"', (type) => {
    expect(checkImageFile({ type, size: 10 })).toBe('unsupported_type')
  })

  it('recusa acima de 5 MiB', () => {
    expect(checkImageFile({ type: 'image/png', size: 5_242_881 })).toBe('too_large')
  })
})
