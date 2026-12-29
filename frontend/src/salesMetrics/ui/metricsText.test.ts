import { describe, expect, it } from 'vitest'
import { METRICS_NOTICE, metricsErrorMessage } from './metricsText'

describe('metricsErrorMessage', () => {
  it.each([
    [{ kind: 'validation' }, 0, 'O período foi recusado pelo servidor. Confira as datas.'],
    [
      { kind: 'unavailable', retryAfterSeconds: 30 },
      12,
      'Muitas requisições. Tente de novo em 12 s.',
    ],
    [
      { kind: 'unavailable', retryAfterSeconds: 30 },
      0,
      'Muitas requisições. Tente de novo em 30 s.',
    ],
    [{ kind: 'unavailable' }, 0, 'Serviço indisponível. Tente de novo.'],
    [{ kind: 'network' }, 0, 'Não foi possível conectar ao servidor. Tente de novo.'],
    [{ kind: 'unexpected' }, 0, 'Ocorreu um erro inesperado.'],
    [{ kind: 'unauthorized' }, 0, 'Ocorreu um erro inesperado.'],
  ] as const)('%o', (error, waiting, message) => {
    expect(metricsErrorMessage(error, waiting)).toBe(message)
  })

  it('o aviso diz o que é venda, o dia e que não há dinheiro recebido', () => {
    expect(METRICS_NOTICE).toBe(
      'Venda é pedido confirmado, expedido ou não. O dia do pedido é o da criação. O pagamento é feito fora da plataforma: estes números não indicam dinheiro recebido.',
    )
  })
})
