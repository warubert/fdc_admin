import { describe, expect, it } from 'vitest'
import type { EngineeringConflictCode, EngineeringError } from '../domain/engineeringError'
import { engineeringErrorMessage, FIELD_ERRORS } from './specificationMessages'

const conflict = (reason: EngineeringConflictCode, message?: string): EngineeringError => ({
  kind: 'conflict',
  reason,
  ...(message ? { message } : {}),
})

describe('recusas do servidor por código', () => {
  it.each([
    [conflict('duplicate_material'), 'Este material já está na ficha.'],
    [
      { kind: 'validation', reason: 'duplicate_material' } as EngineeringError,
      'Este material já está na ficha.',
    ],
    [
      { kind: 'validation', reason: 'duplicate_sequence' } as EngineeringError,
      'Já existe uma operação com esta sequência.',
    ],
    [
      { kind: 'validation', reason: 'quantity_precision' } as EngineeringError,
      'A conversão para a unidade-base passaria de seis casas decimais. Use outra unidade ou ajuste a quantidade.',
    ],
    [
      { kind: 'validation', reason: 'too_many_entries' } as EngineeringError,
      'A versão pode ter até 200 itens e 100 operações.',
    ],
    [conflict('draft_already_exists'), 'Já existe um rascunho aberto.'],
    [
      conflict('invalid_transition'),
      'Esta versão não está mais em rascunho. Recarregue para ver o estado atual.',
    ],
    [
      conflict('stale_revision'),
      'Esta versão foi alterada em outro lugar. Recarregue para ver o conteúdo atual.',
    ],
    [conflict('archived_variant'), 'Variante arquivada não recebe nova versão nem aprovação.'],
    [conflict('unit_not_allowed'), 'Esta unidade não é permitida para o material.'],
    [
      conflict('machine_work_center_mismatch'),
      'A máquina não pertence ao centro de trabalho da operação.',
    ],
    [
      conflict('incomplete_specification'),
      'Para aprovar, a versão precisa de ao menos um item e uma operação.',
    ],
    [
      conflict('idempotency_key_reused'),
      'Este pedido já foi usado. Confira a lista de versões e tente de novo.',
    ],
  ])('%j → texto próprio', (error, text) => {
    expect(engineeringErrorMessage('save', error).text).toBe(text)
  })

  it('inactive_reference tem texto próprio em português', () => {
    expect(engineeringErrorMessage('approve', conflict('inactive_reference')).text).toBe(
      'A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo.',
    )
    expect(engineeringErrorMessage('save', conflict('inactive_reference')).text).toBe(
      'A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo.',
    )
  })

  it('conflito sem código documentado é genérico', () => {
    expect(engineeringErrorMessage('save', { kind: 'conflict' }).text).toBe(
      'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.',
    )
  })
})

describe('recarregar e resultado incerto', () => {
  it('stale_revision e invalid_transition oferecem recarregar', () => {
    expect(engineeringErrorMessage('save', conflict('stale_revision')).reload).toBe(true)
    expect(engineeringErrorMessage('approve', conflict('invalid_transition')).reload).toBe(true)
    expect(engineeringErrorMessage('save', conflict('duplicate_material')).reload).toBe(false)
  })

  it('resultado incerto numa escrita sem chave oferece recarregar', () => {
    for (const operation of ['save', 'approve', 'obsolete', 'delete'] as const) {
      const message = engineeringErrorMessage(operation, { kind: 'network' })
      expect(message.uncertain).toBe(true)
      expect(message.reload).toBe(true)
      expect(message.text).toBe('Não foi possível confirmar se a alteração foi salva.')
    }
  })

  it('na criação, o resultado incerto oferece tentar de novo e não recarregar', () => {
    const message = engineeringErrorMessage('create', { kind: 'unexpected' })
    expect(message.uncertain).toBe(true)
    expect(message.reload).toBe(false)
    expect(message.text).toMatch(/mesma chave|não duplica/)
  })

  it('503 também é incerto', () => {
    expect(engineeringErrorMessage('save', { kind: 'unavailable' }).uncertain).toBe(true)
  })
})

describe('erros genéricos', () => {
  it.each([
    ['forbidden', 'Você não tem permissão para fazer isso.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
    ['validation', 'Confira os dados informados.'],
  ] as const)('%s', (kind, text) => {
    expect(engineeringErrorMessage('save', { kind }).text).toBe(text)
  })

  it('404 em escrita de conteúdo cita a referência; em outras escritas, a versão', () => {
    expect(engineeringErrorMessage('save', { kind: 'not_found' }).text).toBe(
      'Material, centro, máquina ou versão de origem não está disponível.',
    )
    expect(engineeringErrorMessage('create', { kind: 'not_found' }).text).toBe(
      'Material, centro, máquina ou versão de origem não está disponível.',
    )
    expect(engineeringErrorMessage('approve', { kind: 'not_found' }).text).toBe(
      'Esta versão não está disponível.',
    )
  })

  it('consultas', () => {
    expect(engineeringErrorMessage('query', { kind: 'forbidden' }).text).toBe(
      'Você não tem permissão para acessar esta área.',
    )
    expect(engineeringErrorMessage('query', { kind: 'unavailable' }).text).toBe(
      'O serviço está indisponível. Tente novamente em instantes.',
    )
    expect(engineeringErrorMessage('query', { kind: 'network' }).text).toBe(
      'Não foi possível carregar. Tente novamente.',
    )
  })
})

describe('erros de campo', () => {
  it('cada erro do domínio tem texto', () => {
    expect(FIELD_ERRORS.quantity.not_positive).toBe('A quantidade deve ser maior que zero.')
    expect(FIELD_ERRORS.materialId.duplicate).toBe('Este material já está na ficha.')
    expect(FIELD_ERRORS.sequence.duplicate).toBe('Já existe uma operação com esta sequência.')
    expect(FIELD_ERRORS.plannedLossPercent.too_high).toBe('A perda deve ser menor que 100.')
    expect(FIELD_ERRORS.form.both_times_zero).toBe('Informe ao menos um dos tempos maior que zero.')
    expect(FIELD_ERRORS.notes.too_long).toBe('Use no máximo 1.000 caracteres.')
  })
})
