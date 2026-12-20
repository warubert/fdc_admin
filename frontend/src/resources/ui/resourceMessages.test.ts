import { describe, expect, it } from 'vitest'
import type { ResourceError } from '../domain/resourceError'
import { resourceErrorMessage, RESOURCE_GONE } from './resourceMessages'

const error = (kind: ResourceError['kind'], reason?: ResourceError['reason']): ResourceError =>
  reason ? { kind, reason } : { kind }

describe('mensagens comuns de escrita', () => {
  it.each([
    ['validation', 'Confira os dados informados.'],
    ['forbidden', 'Você não tem permissão para fazer isso.'],
    ['unavailable', 'O serviço está indisponível. Tente novamente em instantes.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
  ] as const)('%s', (kind, text) => {
    expect(resourceErrorMessage('work_center_save', error(kind))).toEqual({
      field: 'general',
      text,
      uncertain: false,
    })
  })

  it.each(['network', 'unexpected'] as const)('%s é resultado incerto', (kind) => {
    expect(resourceErrorMessage('work_center_save', error(kind))).toEqual({
      field: 'general',
      text: 'Não foi possível confirmar se a alteração foi salva. Recarregue para conferir antes de tentar de novo.',
      uncertain: true,
    })
  })

  it('409 sem código é conflito genérico', () => {
    expect(resourceErrorMessage('work_center_save', error('conflict')).text).toBe(
      'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.',
    )
  })

  it('404 do recurso', () => {
    expect(resourceErrorMessage('work_center_save', error('not_found')).text).toBe(RESOURCE_GONE)
    expect(RESOURCE_GONE).toBe('Este recurso não está disponível.')
  })
})

describe('centro de trabalho', () => {
  it('código repetido fica junto ao campo Código', () => {
    expect(resourceErrorMessage('work_center_save', error('conflict', 'duplicate_code'))).toEqual({
      field: 'code',
      text: 'Já existe um centro de trabalho com esse código.',
      uncertain: false,
    })
  })

  it('um código de outro recurso não vira mensagem de centro', () => {
    expect(
      resourceErrorMessage('work_center_save', error('conflict', 'duplicate_name')).field,
    ).toBe('general')
  })
})

describe('mudança de estado', () => {
  it('404 informa a indisponibilidade e rede é incerta', () => {
    expect(resourceErrorMessage('status', error('not_found')).text).toBe(RESOURCE_GONE)
    expect(resourceErrorMessage('status', error('network')).uncertain).toBe(true)
  })
})

describe('consultas', () => {
  it.each(['network', 'unexpected'] as const)('%s', (kind) => {
    expect(resourceErrorMessage('query', error(kind)).text).toBe(
      'Não foi possível carregar. Tente novamente.',
    )
  })

  it('403 e 503', () => {
    expect(resourceErrorMessage('query', error('forbidden')).text).toBe(
      'Você não tem permissão para acessar esta área.',
    )
    expect(resourceErrorMessage('query', error('unavailable')).text).toBe(
      'O serviço está indisponível. Tente novamente em instantes.',
    )
  })

  it('consulta de um recurso: 404 e 403 são indisponibilidade, sem revelar outra loja', () => {
    expect(resourceErrorMessage('resource_query', error('not_found')).text).toBe(RESOURCE_GONE)
    expect(resourceErrorMessage('resource_query', error('forbidden')).text).toBe(RESOURCE_GONE)
    expect(resourceErrorMessage('resource_query', error('network')).text).toBe(
      'Não foi possível carregar. Tente novamente.',
    )
  })

  it('consultas nunca são tratadas como incertas', () => {
    expect(resourceErrorMessage('query', error('network')).uncertain).toBe(false)
  })
})

describe('mensagens de taxa', () => {
  it.each([
    ['rate_not_after_latest', 'A nova taxa precisa começar depois do início da última taxa.'],
    ['rate_before_today', 'A nova taxa não pode começar antes de hoje.'],
    ['inactive_resource', 'Recursos inativos não recebem taxas novas.'],
    [
      'idempotency_key_reused',
      'Este envio conflita com um anterior. Confira o histórico e envie de novo.',
    ],
  ] as const)('inclusão: %s', (reason, text) => {
    expect(resourceErrorMessage('rate_add', error('conflict', reason))).toEqual({
      field: 'general',
      text,
      uncertain: false,
    })
  })

  it('inclusão: 409 sem código é conflito genérico e rede é incerta', () => {
    expect(resourceErrorMessage('rate_add', error('conflict')).text).toBe(
      'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.',
    )
    expect(resourceErrorMessage('rate_add', error('network')).uncertain).toBe(true)
    expect(resourceErrorMessage('rate_add', error('validation')).text).toBe(
      'Confira os dados informados.',
    )
  })

  it('inclusão: razão de outra operação é ignorada', () => {
    expect(resourceErrorMessage('rate_add', error('conflict', 'rate_already_effective')).text).toBe(
      'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.',
    )
  })

  it('cancelamento: rate_already_effective', () => {
    expect(
      resourceErrorMessage('rate_cancel', error('conflict', 'rate_already_effective')).text,
    ).toBe('Essa taxa já começou a valer e não pode ser cancelada.')
    expect(resourceErrorMessage('rate_cancel', error('not_found')).text).toBe(RESOURCE_GONE)
  })
})

describe('máquina, função e colaborador', () => {
  it.each([
    [
      'machine_save',
      error('conflict', 'duplicate_code'),
      'code',
      'Já existe uma máquina com esse código.',
    ],
    [
      'machine_save',
      error('conflict', 'inactive_reference'),
      'reference',
      'Esse centro de trabalho está inativo. Escolha um centro ativo.',
    ],
    [
      'machine_save',
      error('not_found'),
      'reference',
      'Esse centro de trabalho não está mais disponível.',
    ],
    [
      'job_function_save',
      error('conflict', 'duplicate_name'),
      'name',
      'Já existe uma função com esse nome.',
    ],
    [
      'employee_save',
      error('conflict', 'duplicate_registration_code'),
      'registration',
      'Já existe um colaborador com essa matrícula.',
    ],
    [
      'employee_save',
      error('conflict', 'inactive_reference'),
      'reference',
      'Essa função está inativa. Escolha uma função ativa.',
    ],
    ['employee_save', error('not_found'), 'reference', 'Essa função não está mais disponível.'],
  ] as const)('%s: %j', (operation, failure, field, text) => {
    expect(resourceErrorMessage(operation, failure)).toEqual({ field, text, uncertain: false })
  })

  it('a função não tem 404 de referência; o 404 é do recurso', () => {
    expect(resourceErrorMessage('job_function_save', error('not_found')).text).toBe(RESOURCE_GONE)
  })

  it.each(['machine_save', 'job_function_save', 'employee_save'] as const)(
    '%s: erros comuns e resultado incerto sem dados digitados',
    (operation) => {
      expect(resourceErrorMessage(operation, error('validation')).text).toBe(
        'Confira os dados informados.',
      )
      expect(resourceErrorMessage(operation, error('network')).uncertain).toBe(true)
      expect(resourceErrorMessage(operation, error('conflict')).text).toContain('conflito')
    },
  )
})
