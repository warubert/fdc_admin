// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createFakeStorefrontGateway,
  domain,
  settings,
  storefrontFail,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import type { Domain } from '../domain/domain'
import { SettingsScreen } from './SettingsScreen'
import { ALL_STOREFRONT, READ, READ_MANAGE, renderStorefront } from './testing/renderStorefront'

afterEach(cleanup)

async function show(domains: Domain[] = [domain()], permissions = ALL_STOREFRONT) {
  const storefrontGateway = createFakeStorefrontGateway()
  storefrontGateway.respond('listDomains', storefrontOk(domains))
  return renderStorefront(<SettingsScreen />, { storefrontGateway, permissions })
}

const dialog = () => within(screen.getByRole('dialog'))
const field = () => screen.getByRole('textbox', { name: 'Domínio' })
const register = () => screen.getByRole('button', { name: 'Cadastrar domínio' })

describe('SettingsScreen', () => {
  it('mostra o endereço público em leitura, a situação e os domínios', async () => {
    await show()
    expect(await screen.findByText('loja-alfa')).toBeTruthy()
    expect(screen.getByText('O endereço público não pode ser alterado.')).toBeTruthy()
    expect(screen.getByText('Fechada')).toBeTruthy()
    expect(screen.getByText('Real (BRL)')).toBeTruthy()
    expect(await screen.findByText('Domínios (1 de 5)')).toBeTruthy()
    expect(screen.getByText('loja-alfa.exemplo.com.br')).toBeTruthy()
    expect(screen.getByText('Aguardando verificação')).toBeTruthy()
    expect(screen.getByText(/Um domínio aguardando verificação não abre a loja/)).toBeTruthy()
  })

  it('abre a vitrine só depois de confirmar', async () => {
    const { user, storefrontGateway } = await show()
    storefrontGateway.respond('saveSettings', storefrontOk(settings({ isOpen: true })))
    await user.click(await screen.findByRole('button', { name: 'Abrir a vitrine' }))
    expect(storefrontGateway.calls.saveSettings).toHaveLength(0)
    expect(dialog().getByText(/ficam visíveis para qualquer pessoa/)).toBeTruthy()
    await user.click(dialog().getByRole('button', { name: 'Abrir' }))
    expect(storefrontGateway.calls.saveSettings[0]).toEqual([
      { isOpen: true, timezone: 'America/Sao_Paulo' },
    ])
    expect(await screen.findByRole('button', { name: 'Fechar a vitrine' })).toBeTruthy()
  })

  it('salva o fuso mantendo a situação', async () => {
    const { user, storefrontGateway } = await show()
    storefrontGateway.respond(
      'saveSettings',
      storefrontOk(settings({ timezone: 'America/Manaus' })),
    )
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Fuso horário' }),
      'America/Manaus',
    )
    await user.click(screen.getByRole('button', { name: 'Salvar fuso' }))
    expect(storefrontGateway.calls.saveSettings[0]).toEqual([
      { isOpen: false, timezone: 'America/Manaus' },
    ])
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Salvar fuso' })).toHaveProperty('disabled', true),
    )
  })

  it('valida o domínio antes do envio e cadastra normalizado', async () => {
    const { user, storefrontGateway } = await show([])
    expect(await screen.findByText('Nenhum domínio cadastrado.')).toBeTruthy()
    await user.type(field(), 'https://loja.com')
    await user.click(register())
    expect(screen.getByText(/Informe só o domínio/)).toBeTruthy()
    await user.clear(field())
    await user.type(field(), 'localhost')
    await user.click(register())
    expect(screen.getByText('Endereços IP e localhost não são aceitos.')).toBeTruthy()
    expect(storefrontGateway.calls.registerDomain).toHaveLength(0)
    storefrontGateway.respond('registerDomain', storefrontOk(domain({ hostname: 'nova.com' })))
    await user.clear(field())
    await user.type(field(), ' Nova.COM ')
    await user.click(register())
    expect(storefrontGateway.calls.registerDomain[0]).toEqual(['nova.com'])
    expect(await screen.findByText('nova.com')).toBeTruthy()
    expect(field()).toHaveProperty('value', '')
  })

  it('domínio em uso é recusado sem apagar o digitado', async () => {
    const { user, storefrontGateway } = await show([])
    storefrontGateway.respond('registerDomain', storefrontFail('conflict', 'domain_taken'))
    await user.type(await screen.findByRole('textbox', { name: 'Domínio' }), 'loja.com')
    await user.click(register())
    expect((await screen.findByRole('alert')).textContent).toBe('Este domínio já está em uso.')
    expect(field()).toHaveProperty('value', 'loja.com')
  })

  it('o 422 aparece no campo', async () => {
    const { user, storefrontGateway } = await show([])
    storefrontGateway.respond('registerDomain', storefrontFail('validation'))
    await user.type(await screen.findByRole('textbox', { name: 'Domínio' }), 'loja.com')
    await user.click(register())
    await waitFor(() => expect(field().getAttribute('aria-invalid')).toBe('true'))
    const described = field().getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(described)?.textContent).toBe(
      'Domínio inválido ou limite atingido.',
    )
    expect(field()).toHaveProperty('value', 'loja.com')
  })

  it('com 5 domínios não cadastra; remover pede confirmação', async () => {
    const five = [1, 2, 3, 4, 5].map((i) => domain({ id: `d${i}`, hostname: `d${i}.com` }))
    const { user, storefrontGateway } = await show(five)
    expect(await screen.findByText('A loja aceita no máximo 5 domínios.')).toBeTruthy()
    expect(register()).toHaveProperty('disabled', true)
    await user.click(screen.getByRole('button', { name: 'Remover d1.com' }))
    expect(storefrontGateway.calls.removeDomain).toHaveLength(0)
    await user.click(dialog().getByRole('button', { name: 'Remover' }))
    expect(storefrontGateway.calls.removeDomain[0]).toEqual(['d1'])
    await waitFor(() => expect(screen.queryByText('d1.com')).toBeNull())
  })

  it.each([
    ['gestor de catálogo', READ_MANAGE],
    ['auditor', READ],
  ])('%s só lê', async (_role, permissions) => {
    await show([domain()], permissions)
    expect(await screen.findByText('loja-alfa.exemplo.com.br')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })
})
