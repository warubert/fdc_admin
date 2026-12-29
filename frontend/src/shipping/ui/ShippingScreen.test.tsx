// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeShippingGateway,
  method,
  neverSaved,
  region,
  settings,
  shippingFail,
  shippingOk,
} from '../application/testing/fakeShippingGateway'
import type { ShippingSettings } from '../domain/shippingSettings'
import { ShippingScreen } from './ShippingScreen'
import { READ, renderShipping, switchStore } from './testing/renderShipping'

beforeEach(() => vi.stubEnv('TZ', 'America/Sao_Paulo'))
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

const EMPTY = 'Nenhuma região configurada. A loja pública não entrega em nenhum CEP.'
const full = settings({
  regions: [
    region({
      methods: [
        method(),
        method({
          code: '2',
          name: 'Expressa',
          fee: '29.90',
          freeShippingMinSubtotal: '1199.90',
          transitMinDays: 1,
          transitMaxDays: 1,
        }),
      ],
    }),
  ],
})

describe('ShippingScreen', () => {
  it('sem shipping.read: acesso negado, sem consulta', async () => {
    const { shippingGateway } = await renderShipping(<ShippingScreen />, { permissions: [] })
    expect(
      screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
    ).toBeTruthy()
    expect(shippingGateway.calls.getSettings).toEqual([])
  })

  it('carregando', async () => {
    const pending = deferred<Result<ShippingSettings>>()
    await renderShipping(<ShippingScreen />, {
      shippingGateway: createFakeShippingGateway({ getSettings: () => pending.promise }),
    })
    expect(screen.getByRole('status').textContent).toBe('Carregando frete…')
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
  })

  it('erro de leitura permite tentar de novo', async () => {
    const shippingGateway = createFakeShippingGateway({
      getSettings: shippingFail('unavailable'),
    })
    const { user } = await renderShipping(<ShippingScreen />, {
      permissions: READ,
      shippingGateway,
    })
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente novamente em instantes.',
    )
    shippingGateway.respond('getSettings', shippingOk(full))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { name: 'Capital' })).toBeTruthy()
  })

  it.each([
    ['leitura', READ],
    ['gestão', undefined],
  ])('loja sem regiões (%s): aviso e zero dias', async (_, permissions) => {
    await renderShipping(<ShippingScreen />, {
      ...(permissions && { permissions }),
      shippingGateway: createFakeShippingGateway({ getSettings: shippingOk(neverSaved()) }),
    })
    expect(await screen.findByText(EMPTY)).toBeTruthy()
    if (permissions) expect(screen.getByText('Dias de preparo: 0')).toBeTruthy()
    else expect(screen.getByLabelText<HTMLInputElement>('Dias de preparo').value).toBe('0')
    expect(screen.queryByText(/Atualizado em/)).toBeNull()
  })

  it('leitura mostra a configuração sem campos nem "Salvar"', async () => {
    await renderShipping(<ShippingScreen />, {
      permissions: READ,
      shippingGateway: createFakeShippingGateway({ getSettings: shippingOk(full) }),
    })
    expect(await screen.findByRole('heading', { name: 'Capital' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Frete' })).toBeTruthy()
    expect(screen.getByText('Dias de preparo: 2')).toBeTruthy()
    expect(screen.getByText('CEP 01000-000 a 01999-999')).toBeTruthy()
    expect(screen.getByText('R$ 15,00')).toBeTruthy()
    expect(screen.getByText('Sem frete grátis')).toBeTruthy()
    expect(screen.getByText('Frete grátis a partir de R$ 1.199,90')).toBeTruthy()
    expect(screen.getByText('2 a 4 dias')).toBeTruthy()
    expect(screen.getByText('1 dia')).toBeTruthy()
    expect(screen.getByText('Atualizado em 28/12/2026, 23:37.')).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
  })

  it('a troca de loja descarta e relê', async () => {
    const beta = settings({ regions: [region({ name: 'Região da Beta' })] })
    const late = deferred<Result<ShippingSettings>>()
    let calls = 0
    const shippingGateway = createFakeShippingGateway({
      getSettings: () => (calls++ === 0 ? late.promise : shippingOk(beta)),
    })
    const { store } = await renderShipping(<ShippingScreen />, {
      permissions: READ,
      shippingGateway,
    })
    await switchStore(store)
    expect(await screen.findByRole('heading', { name: 'Região da Beta' })).toBeTruthy()
    await act(async () => late.resolve(shippingOk(full)))
    expect(screen.queryByRole('heading', { name: 'Capital' })).toBeNull()
  })

  it('acesso negado se a nova loja não permite ver o frete', async () => {
    const { store } = await renderShipping(<ShippingScreen />, {
      permissions: READ,
      betaPermissions: [],
    })
    await screen.findByRole('heading', { name: 'Capital' })
    await switchStore(store)
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Capital' })).toBeNull()
  })

  it('ao voltar à página, o formulário parte da leitura nova, não da guardada', async () => {
    const shippingGateway = createFakeShippingGateway({ getSettings: shippingOk(full) })
    const first = await renderShipping(<ShippingScreen />, { shippingGateway })
    await screen.findByLabelText('Dias de preparo')
    first.unmount()
    shippingGateway.respond('getSettings', shippingOk(settings({ preparationDays: 7 })))
    const { renderWithStore } = await import('../../test/renderWithStore')
    renderWithStore(<ShippingScreen />, { store: first.store })
    await vi.waitFor(() =>
      expect(screen.getByLabelText<HTMLInputElement>('Dias de preparo').value).toBe('7'),
    )
  })
})
