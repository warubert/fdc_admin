import { describe, expect, it } from 'vitest'
import type { OrderError } from '../domain/order'
import { orderErrorMessage } from './orderMessages'

const cases: [OrderError, string][] = [
  [
    { kind: 'conflict', reason: 'order_transition_not_allowed' },
    'O estado atual do pedido não permite esta operação. O pedido foi atualizado.',
  ],
  [
    { kind: 'conflict', reason: 'insufficient_stock' },
    'Falta estoque para expedir todos os itens. Nada foi baixado.',
  ],
  [
    { kind: 'conflict', reason: 'shipment_closed' },
    'A expedição já foi encerrada (entregue ou devolvida). O pedido foi atualizado.',
  ],
  [
    { kind: 'conflict', reason: 'idempotency_key_conflict' },
    'Este envio já foi usado com outros dados. Revise e envie de novo.',
  ],
  [{ kind: 'conflict' }, 'O pedido mudou. Atualize e tente de novo.'],
  [
    { kind: 'validation' },
    'Os dados foram recusados. Confira os campos (instantes não podem ser futuros nem anteriores ao permitido).',
  ],
  [{ kind: 'not_found' }, 'Pedido não encontrado.'],
  [{ kind: 'forbidden' }, 'Você não tem permissão para esta operação.'],
  [{ kind: 'unavailable', retryAfterSeconds: 30 }, 'Muitas requisições. Tente de novo em 30 s.'],
  [{ kind: 'unavailable' }, 'Serviço indisponível. Tente de novo.'],
  [{ kind: 'network' }, 'Não foi possível confirmar o resultado.'],
  [{ kind: 'unexpected' }, 'Ocorreu um erro inesperado.'],
]

describe('mensagens dos pedidos', () => {
  it.each(cases)('%j', (error, message) => {
    expect(orderErrorMessage(error)).toBe(message)
    expect(message).not.toMatch(/\bpag[oa]\b/i)
  })

  it('falha de rede numa leitura não fala de resultado', () => {
    expect(orderErrorMessage({ kind: 'network' }, 'read')).toBe(
      'Não foi possível conectar ao servidor. Tente de novo.',
    )
  })
})
