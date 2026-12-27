import { describe, expect, it } from 'vitest'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import { teamErrorMessage } from './teamMessages'

const CONNECTION = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'

describe('mensagens da lista', () => {
  it.each<[CatalogErrorKind, string]>([
    ['forbidden', 'Você não tem permissão para ver a equipe desta loja.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['network', CONNECTION],
    ['unexpected', CONNECTION],
    ['unauthorized', 'Não foi possível carregar a equipe.'],
  ])('%s', (kind, text) => {
    expect(teamErrorMessage('list', { kind }).text).toBe(text)
  })
})

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const UNCERTAIN =
  'Não foi possível confirmar se a alteração foi feita. Confira a lista antes de tentar de novo.'

describe('mensagens da troca de papel', () => {
  it.each<[CatalogErrorKind, string]>([
    ['forbidden', 'Você não tem permissão para alterar este membro.'],
    ['not_found', 'Este membro não faz mais parte da equipe.'],
    ['validation', 'Este papel não pode ser atribuído.'],
    ['unauthorized', SESSION],
    ['unavailable', UNAVAILABLE],
    ['network', UNCERTAIN],
    ['unexpected', UNCERTAIN],
  ])('%s', (kind, text) => {
    expect(teamErrorMessage('changeRole', { kind }).text).toBe(text)
  })
})

describe('mensagens do convite', () => {
  it('e-mail de membro é mostrado no campo E-mail', () => {
    expect(teamErrorMessage('invite', { kind: 'conflict' })).toEqual({
      text: 'Esta pessoa já faz parte da equipe.',
      field: 'email',
    })
  })

  const uncertain =
    'Não foi possível confirmar se o convite foi enviado. Confira a lista antes de tentar de novo.'

  it.each<[CatalogErrorKind, string]>([
    ['validation', 'Não foi possível enviar. Verifique o e-mail e o papel.'],
    ['unavailable', 'O envio de convites não está disponível agora. Tente novamente mais tarde.'],
    ['forbidden', 'Você não tem permissão para convidar membros.'],
    ['unauthorized', SESSION],
    ['network', uncertain],
    ['unexpected', uncertain],
  ])('%s', (kind, text) => {
    expect(teamErrorMessage('invite', { kind })).toEqual({ text })
  })
})

describe('mensagens da remoção', () => {
  const email = 'a@example.test'

  it.each<[CatalogErrorKind, string]>([
    ['forbidden', `Não foi possível remover ${email}. A lista foi atualizada.`],
    ['unauthorized', SESSION],
    ['unavailable', UNAVAILABLE],
    ['network', UNCERTAIN],
    ['unexpected', UNCERTAIN],
  ])('%s', (kind, text) => {
    expect(teamErrorMessage('remove', { kind }, { email })).toEqual({ text })
  })
})
