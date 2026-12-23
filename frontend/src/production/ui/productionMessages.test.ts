import { describe, expect, it } from 'vitest'
import type { ProductionConflictCode } from '../domain/productionError'
import {
  CONFLICT_MESSAGES,
  ORDER_NOT_FOUND,
  UNCERTAIN_MESSAGE,
  VALIDATION_MESSAGE,
  productionMessage,
} from './productionMessages'

const CODES = Object.keys(CONFLICT_MESSAGES) as ProductionConflictCode[]

describe('mensagens por código de 409 (SC-003)', () => {
  it('cobre os dezoito códigos documentados', () => {
    expect([...CODES].sort()).toEqual(
      [
        'invalid_transition',
        'stale_revision',
        'archived_variant',
        'no_current_specification',
        'specification_not_current',
        'inactive_reference',
        'no_standard_cost',
        'insufficient_availability',
        'not_planned',
        'order_not_in_progress',
        'operation_not_started',
        'reason_required',
        'already_reversed',
        'machine_not_in_work_center',
        'output_exceeds_planned',
        'operations_not_completed',
        'insufficient_stock',
        'idempotency_key_reused',
      ].sort(),
    )
  })

  it.each(CODES)('%s tem texto próprio, em português, sem ids', (code) => {
    const message = productionMessage({ kind: 'conflict', code })
    expect(message.text).toBe(CONFLICT_MESSAGES[code])
    expect(message.text).toMatch(/[a-zç]/)
    expect(message.text).not.toMatch(/[0-9a-f]{8}-/)
  })

  it('textos exatos de contracts/ui-production.md', () => {
    expect(productionMessage({ kind: 'conflict', code: 'invalid_transition' }).text).toBe(
      'A ordem mudou de estado. Os dados foram atualizados.',
    )
    expect(productionMessage({ kind: 'conflict', code: 'no_standard_cost' }).text).toBe(
      'A variante não tem custo padrão vigente. Fixe o custo padrão antes de liberar.',
    )
    expect(productionMessage({ kind: 'conflict', code: 'reason_required' })).toMatchObject({
      text: 'Informe o motivo do consumo acima do planejado.',
      field: 'reason',
    })
  })

  it('recarrega a ordem nos conflitos de estado', () => {
    for (const code of ['invalid_transition', 'stale_revision', 'order_not_in_progress'] as const) {
      expect(productionMessage({ kind: 'conflict', code }).reload).toBe(true)
    }
    expect(productionMessage({ kind: 'conflict', code: 'already_reversed' }).reload).toBe(false)
  })

  it('uma escrita pode trocar o texto de um código sem mudar o padrão (PB-004 da etapa 15)', () => {
    const error = { kind: 'conflict', code: 'operations_not_completed' } as const
    expect(
      productionMessage(error, 'write', { operations_not_completed: 'Outro texto.' }).text,
    ).toBe('Outro texto.')
    expect(productionMessage(error).text).toBe(
      'Conclua todas as operações antes de concluir a ordem.',
    )
    expect(
      productionMessage({ kind: 'conflict', code: 'already_reversed' }, 'write', {
        operations_not_completed: 'Outro texto.',
      }).text,
    ).toBe(CONFLICT_MESSAGES.already_reversed)
  })

  it('conflito sem código é genérico e recarrega', () => {
    expect(productionMessage({ kind: 'conflict' })).toMatchObject({ reload: true, retry: false })
  })
})

describe('demais falhas', () => {
  it('validação, 404, 403 e sessão', () => {
    expect(productionMessage({ kind: 'validation' }).text).toBe(VALIDATION_MESSAGE)
    expect(productionMessage({ kind: 'not_found' }).text).toBe(ORDER_NOT_FOUND)
    expect(productionMessage({ kind: 'forbidden' }).text).toMatch(/permissão/)
    expect(productionMessage({ kind: 'unauthorized' }).text).toMatch(/sessão/)
  })

  it('rede em escrita: resultado incerto, recarregar e tentar de novo', () => {
    expect(productionMessage({ kind: 'network' }, 'write')).toEqual({
      text: UNCERTAIN_MESSAGE,
      reload: true,
      retry: true,
    })
    expect(productionMessage({ kind: 'unexpected' }, 'write').retry).toBe(true)
  })

  it('rede em consulta: mensagem de carregamento, sem recarregar', () => {
    expect(productionMessage({ kind: 'network' }, 'query')).toMatchObject({
      reload: false,
      retry: false,
    })
  })

  it('429 informa a espera e não é resultado incerto', () => {
    expect(
      productionMessage({ kind: 'unavailable', rateLimited: true, retryAfter: 9 }).text,
    ).toContain('9 segundos')
    expect(
      productionMessage({ kind: 'unavailable', rateLimited: true, retryAfter: null }).text,
    ).toContain('um instante')
    expect(productionMessage({ kind: 'unavailable', rateLimited: true, retryAfter: 9 }).retry).toBe(
      false,
    )
  })

  it('503 em consulta é indisponibilidade; em escrita, incerto', () => {
    expect(productionMessage({ kind: 'unavailable' }, 'query').text).toMatch(/indisponível/)
    expect(productionMessage({ kind: 'unavailable' }, 'write').retry).toBe(true)
  })
})
