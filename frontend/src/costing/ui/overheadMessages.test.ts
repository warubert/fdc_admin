import { describe, expect, it } from 'vitest'
import { overheadErrorMessage } from './overheadMessages'

describe('overheadErrorMessage', () => {
  it.each([
    ['rate_not_after_latest', 'A taxa precisa começar depois da última taxa cadastrada.'],
    ['rate_before_today', 'A nova taxa não pode começar antes de hoje.'],
    ['idempotency_key_reused', 'Esta tentativa já foi usada. Feche e tente de novo.'],
  ] as const)('incluir, 409 %s', (code, text) => {
    expect(overheadErrorMessage('create', { kind: 'conflict', code })).toEqual({
      text,
      uncertain: false,
    })
  })

  it('cancelar, 409 rate_already_effective', () => {
    expect(
      overheadErrorMessage('cancel', { kind: 'conflict', code: 'rate_already_effective' }),
    ).toEqual({
      text: 'Esta taxa já começou a valer e não pode ser cancelada.',
      uncertain: false,
    })
  })

  it('422 e 409 sem código', () => {
    expect(overheadErrorMessage('create', { kind: 'validation' }).text).toBe(
      'Confira os dados informados.',
    )
    expect(overheadErrorMessage('create', { kind: 'conflict' })).toEqual({
      text: 'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.',
      uncertain: false,
    })
  })

  it.each(['network', 'unexpected', 'unavailable'] as const)(
    'incluir, %s: resultado incerto, mensagem própria',
    (kind) => {
      const message = overheadErrorMessage('create', { kind })
      expect(message.uncertain).toBe(true)
      expect(message.text).not.toBe('')
    },
  )

  it('cancelar sem confirmação do servidor pede conferir o histórico', () => {
    expect(overheadErrorMessage('cancel', { kind: 'network' }).text).toBe(
      'Não foi possível confirmar o cancelamento. Confira o histórico.',
    )
  })

  it('consulta usa a mensagem de consulta do custeio', () => {
    expect(overheadErrorMessage('query', { kind: 'network' })).toMatchObject({
      text: 'Não foi possível carregar. Tente novamente.',
      uncertain: false,
    })
  })

  it('código de outra operação não vira mensagem própria', () => {
    expect(
      overheadErrorMessage('create', { kind: 'conflict', code: 'rate_already_effective' }).text,
    ).not.toBe('Esta taxa já começou a valer e não pode ser cancelada.')
  })
})
