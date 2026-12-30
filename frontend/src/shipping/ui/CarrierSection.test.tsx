// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { createRecordingStore } from '../../identity/application/testing/recordingStore'
import type { Result } from '../application/ports'
import { connectCarrier } from '../application/shippingThunks'
import {
  carrier,
  createFakeShippingGateway,
  neverSaved,
  shippingFail,
  shippingOk,
  type FakeShippingResponses,
} from '../application/testing/fakeShippingGateway'
import type { Carrier } from '../domain/carrier'
import { ShippingScreen } from './ShippingScreen'
import { READ, renderShipping, switchStore } from './testing/renderShipping'

beforeEach(() => vi.stubEnv('TZ', 'America/Sao_Paulo'))
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

const disconnected = (overrides: Partial<Carrier> = {}) =>
  carrier({ status: 'disconnected', connectedAt: null, ...overrides })
const rejected = carrier({ status: 'rejected' })

async function render(
  current: Carrier,
  responses: Partial<FakeShippingResponses> = {},
  permissions?: string[],
) {
  const shippingGateway = createFakeShippingGateway({
    getCarrier: shippingOk(current),
    ...responses,
  })
  const rendered = await renderShipping(<ShippingScreen />, {
    shippingGateway,
    ...(permissions && { permissions }),
  })
  await screen.findByRole('region', { name: 'SuperFrete' })
  return rendered
}

const section = () => within(screen.getByRole('region', { name: 'SuperFrete' }))
const button = (name: string) => section().getByRole<HTMLButtonElement>('button', { name })
const tokenField = () => section().getByLabelText<HTMLInputElement>('Token do SuperFrete')
const noTokenField = () => expect(section().queryByLabelText('Token do SuperFrete')).toBeNull()

describe('SuperFrete — situação', () => {
  it('available: false esconde a seção e mantém a tabela', async () => {
    const { shippingGateway } = await renderShipping(<ShippingScreen />)
    await screen.findByLabelText('Dias de preparo')
    await waitFor(() => expect(shippingGateway.calls.getCarrier).toHaveLength(1))
    expect(screen.queryByText('SuperFrete')).toBeNull()
  })

  it('desconectado: campo mascarado, sem preenchimento automático, e a ajuda', async () => {
    await render(disconnected())
    expect(tokenField().type).toBe('password')
    expect(tokenField().autocomplete).toBe('new-password')
    expect(tokenField().name).toBe('')
    expect(
      section()
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      'https://web.superfrete.com/#/integrations',
      'https://sandbox.superfrete.com/#/integrations',
    ])
    expect(
      section().getByText(/ativado, mas sem conexão: a tabela por região continua/),
    ).toBeTruthy()
    expect(section().queryByRole('button', { name: 'Desconectar…' })).toBeNull()
  })

  it('conectado: data e ações, sem o campo do token', async () => {
    await render(carrier())
    expect(section().getByText('Conectado em 30/12/2026, 12:00')).toBeTruthy()
    noTokenField()
    expect(button('Trocar token').disabled).toBe(false)
    expect(button('Desconectar…').disabled).toBe(false)
  })

  it('recusado: avisa e pede outro token', async () => {
    await render(rejected)
    expect(
      section().getByText(/O SuperFrete recusou o token.*usando a tabela por região/),
    ).toBeTruthy()
    expect(tokenField()).toBeTruthy()
  })

  it.each([
    ['conectado', carrier(), 'Conectado em 30/12/2026, 12:00'],
    ['desconectado', disconnected(), 'Não conectado'],
    ['recusado', rejected, 'Token recusado'],
  ])('só leitura, %s: situação sem controles', async (_, current, label) => {
    await render(current, {}, READ)
    expect(section().getByText(label)).toBeTruthy()
    expect(section().getByText('50000-123')).toBeTruthy()
    expect(section().getByText('A partir de R$ 400,00')).toBeTruthy()
    noTokenField()
    expect(section().queryByRole('button')).toBeNull()
    expect(section().queryByRole('checkbox')).toBeNull()
  })

  it('falha ao ler não derruba a tabela e permite tentar de novo', async () => {
    const { user, shippingGateway } = await render(carrier(), {
      getCarrier: shippingFail('unavailable'),
    })
    expect(await screen.findByLabelText('Dias de preparo')).toBeTruthy()
    shippingGateway.respond('getCarrier', shippingOk(carrier()))
    await user.click(button('Tentar de novo'))
    await waitFor(() => expect(button('Trocar token')).toBeTruthy())
  })

  it('sem regiões e com o SuperFrete em uso, não diz que a loja não entrega', async () => {
    await render(carrier(), { getSettings: shippingOk(neverSaved()) })
    expect(await screen.findByText(/Quando o SuperFrete não puder cotar/)).toBeTruthy()
  })
})

describe('SuperFrete — token', () => {
  it('conecta: espera, um envio só, e limpa o campo', async () => {
    const pending = deferred<Result<Carrier>>()
    const { user, shippingGateway, store } = await render(disconnected(), {
      connectCarrier: () => pending.promise,
    })
    await user.type(tokenField(), '  segredo ')
    await user.click(button('Conectar'))
    expect(section().getByText(/Verificando o token/)).toBeTruthy()
    expect(button('Conectar').disabled).toBe(true)
    await user.click(button('Conectar'))
    await act(async () => pending.resolve(shippingOk(carrier())))
    expect(await section().findByText('SuperFrete conectado.')).toBeTruthy()
    expect(shippingGateway.calls.connectCarrier).toEqual(['segredo'])
    noTokenField()
    await user.click(button('Trocar token'))
    expect(tokenField().value).toBe('')
    expect(JSON.stringify(store.getState())).not.toContain('segredo')
  })

  it('o token não aparece nas ações do Redux', async () => {
    const { store, actions } = createRecordingStore()
    await store.dispatch(connectCarrier({ token: () => 'segredo' }))
    expect(actions.length).toBeGreaterThan(0)
    expect(JSON.stringify(actions)).not.toContain('segredo')
  })

  it('em branco não envia', async () => {
    const { user, shippingGateway } = await render(disconnected())
    await user.type(tokenField(), '   ')
    await user.click(button('Conectar'))
    expect(section().getByText('Cole o token.')).toBeTruthy()
    expect(shippingGateway.calls.connectCarrier).toEqual([])
  })

  it.each([
    [shippingFail('validation', 'carrier_token_invalid'), 'Token inválido. Confira', ''],
    [shippingFail('unavailable', 'carrier_unavailable'), 'Não foi possível verificar', 'ruim'],
    [shippingFail('unavailable', 'carrier_not_configured'), 'indisponível na plataforma', 'ruim'],
  ])('troca recusada (%j) mantém a conexão', async (failure, text, value) => {
    const { user } = await render(carrier(), { connectCarrier: failure })
    await user.click(button('Trocar token'))
    await user.type(tokenField(), 'ruim')
    await user.click(button('Salvar novo token'))
    const alert = await section().findByRole('alert')
    expect(alert.textContent).toContain(text)
    expect(alert.textContent).toContain('A conexão anterior continua valendo.')
    expect(tokenField().value).toBe(value)
    expect(section().getByText('Conectado em 30/12/2026, 12:00')).toBeTruthy()
  })

  it('origem desconhecida ao enviar o token: não culpa o token nem o apaga', async () => {
    const { user } = await render(disconnected(), {
      connectCarrier: shippingFail('validation', 'carrier_origin_not_found'),
    })
    await user.type(tokenField(), 'bom')
    await user.click(button('Conectar'))
    expect((await section().findByRole('alert')).textContent).toContain('CEP de origem salvo')
    expect(tokenField().value).toBe('bom')
    expect(tokenField().getAttribute('aria-invalid')).toBeNull()
  })

  it('sem resposta clara, relê a situação sem reenviar', async () => {
    const { user, shippingGateway } = await render(disconnected(), {
      connectCarrier: shippingFail('network'),
    })
    await user.type(tokenField(), 'x')
    await user.click(button('Conectar'))
    await waitFor(() => expect(shippingGateway.calls.getCarrier).toHaveLength(2))
    expect(shippingGateway.calls.connectCarrier).toHaveLength(1)
  })

  it('a troca de loja descarta o token digitado', async () => {
    const { user, store } = await render(disconnected())
    await user.type(tokenField(), 'segredo')
    await switchStore(store)
    await waitFor(() => expect(tokenField().value).toBe(''))
  })
})

describe('SuperFrete — desconectar', () => {
  it('confirma, avisa do painel do SuperFrete e volta ao campo do token', async () => {
    const { user, shippingGateway } = await render(carrier())
    await user.click(button('Desconectar…'))
    const dialog = within(screen.getByRole('dialog', { name: 'Desconectar o SuperFrete?' }))
    expect(dialog.getByText(/remova-o também no painel do SuperFrete/)).toBeTruthy()
    expect(shippingGateway.calls.disconnectCarrier).toBe(0)
    await user.click(dialog.getByRole('button', { name: 'Desconectar' }))
    expect(await section().findByText('SuperFrete desconectado.')).toBeTruthy()
    expect(shippingGateway.calls.disconnectCarrier).toBe(1)
    expect(tokenField()).toBeTruthy()
  })

  it('a falha fica no diálogo', async () => {
    const { user } = await render(carrier(), { disconnectCarrier: shippingFail('unavailable') })
    await user.click(button('Desconectar…'))
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: 'Desconectar' }))
    expect((await dialog.findByRole('alert')).textContent).toContain('Serviço indisponível')
  })
})

describe('SuperFrete — configurações', () => {
  const postalCode = () => section().getByLabelText<HTMLInputElement>('CEP de origem')
  const enabled = () => section().getByRole<HTMLInputElement>('checkbox')

  it('envia sempre os três campos', async () => {
    const { user, shippingGateway } = await render(carrier())
    await user.click(enabled())
    await user.click(button('Salvar SuperFrete'))
    expect(await section().findByText('Configurações do SuperFrete salvas.')).toBeTruthy()
    expect(shippingGateway.calls.replaceCarrier).toEqual([
      {
        enabled: false,
        origin_postal_code: '50000123',
        free_shipping_min_subtotal: { amount: '400.00', currency: 'BRL' },
      },
    ])
    expect(section().getByText(/só a opção mais barata do SuperFrete fica grátis/)).toBeTruthy()
  })

  it('ativar exige o CEP de origem e, sem conexão, avisa da tabela', async () => {
    const { user, shippingGateway } = await render(
      disconnected({ enabled: false, originPostalCode: null, freeShippingMinSubtotal: null }),
      { replaceCarrier: shippingOk(disconnected({ freeShippingMinSubtotal: null })) },
    )
    await user.click(enabled())
    expect(section().getByText(/Sem conexão com o SuperFrete, a tabela/)).toBeTruthy()
    await user.click(button('Salvar SuperFrete'))
    expect(section().getByText(/Informe o CEP de origem/)).toBeTruthy()
    expect(shippingGateway.calls.replaceCarrier).toEqual([])
    await user.type(postalCode(), '50000-123')
    await user.click(button('Salvar SuperFrete'))
    expect(await section().findByText(/ativado, mas sem conexão/)).toBeTruthy()
    expect(shippingGateway.calls.replaceCarrier).toEqual([
      { enabled: true, origin_postal_code: '50000123', free_shipping_min_subtotal: null },
    ])
  })

  it('origem desconhecida é apontada no campo do CEP', async () => {
    const { user } = await render(carrier(), {
      replaceCarrier: shippingFail('validation', 'carrier_origin_not_found'),
    })
    await user.click(button('Salvar SuperFrete'))
    expect(await section().findByText(/O SuperFrete não conhece este CEP/)).toBeTruthy()
    expect(postalCode().getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(postalCode()))
  })

  it('a recusa mantém o digitado', async () => {
    const { user } = await render(carrier(), { replaceCarrier: shippingFail('validation') })
    await user.clear(postalCode())
    await user.type(postalCode(), '01000000')
    await user.click(button('Salvar SuperFrete'))
    expect(await section().findByRole('alert')).toBeTruthy()
    expect(postalCode().value).toBe('01000000')
  })
})
