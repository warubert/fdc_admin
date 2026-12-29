import { describe, expect, it } from 'vitest'
import {
  canOfferDelete,
  canOfferPublish,
  canOfferSchedule,
  canOfferUnpublish,
  validateSchedule,
} from './publication'

const ZONE = 'America/Sao_Paulo'
// 2026-12-29T12:00:00Z = 09:00 em São Paulo.
const NOW = Date.UTC(2026, 11, 29, 12) / 1000

const schedule = (start: string, end = '') => validateSchedule({ start, end }, ZONE, NOW)

describe('validateSchedule', () => {
  it('converte início e fim no fuso dado', () => {
    expect(schedule('2026-12-29T10:00', '2026-12-30T10:00')).toEqual({
      value: {
        startsAt: Date.UTC(2026, 11, 29, 13) / 1000,
        endsAt: Date.UTC(2026, 11, 30, 13) / 1000,
      },
    })
    expect(validateSchedule({ start: '2026-12-29T10:00', end: '' }, 'America/Manaus', NOW)).toEqual(
      {
        value: { startsAt: Date.UTC(2026, 11, 29, 14) / 1000, endsAt: null },
      },
    )
  })

  it('exige um início válido', () => {
    expect(schedule('')).toEqual({ errors: { start: 'required' } })
    expect(schedule('2026-02-30T10:00')).toEqual({ errors: { start: 'invalid' } })
  })

  it('recusa fim inválido, antes do início ou no passado', () => {
    expect(schedule('2026-12-29T10:00', 'x')).toEqual({ errors: { end: 'invalid' } })
    expect(schedule('2026-12-29T10:00', '2026-12-29T10:00')).toEqual({
      errors: { end: 'before_start' },
    })
    expect(schedule('2026-12-01T10:00', '2026-12-02T10:00')).toEqual({ errors: { end: 'past' } })
  })
})

describe('transições oferecidas', () => {
  it.each([
    // situação, com imagem, há alterações → publicar, agendar, retirar, excluir
    ['draft', true, false, true, true, false, true],
    ['draft', false, true, false, false, false, true],
    ['scheduled', true, false, true, true, true, false],
    ['scheduled', false, false, false, false, true, false],
    ['published', true, false, false, true, true, false],
    ['published', true, true, true, true, true, false],
    ['published', false, true, false, false, true, false],
  ] as const)(
    '%s (imagem %s, alterações %s)',
    (status, hasImage, unpublished, publish, sched, unpub, del) => {
      expect(canOfferPublish(status, { hasImage, unpublished })).toBe(publish)
      expect(canOfferSchedule(hasImage)).toBe(sched)
      expect(canOfferUnpublish(status)).toBe(unpub)
      expect(canOfferDelete(status)).toBe(del)
    },
  )
})
