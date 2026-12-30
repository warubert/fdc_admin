// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildIdentity,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeShippingGateway,
  method,
  neverSaved,
  region,
  settings,
  shippingFail,
  shippingOk,
  type FakeShippingGateway,
} from '../application/testing/fakeShippingGateway'
import type { ShippingSettings } from '../domain/shippingSettings'
import { ShippingScreen } from './ShippingScreen'
import { renderShipping, switchStore } from './testing/renderShipping'

afterEach(cleanup)

async function render(shippingGateway: FakeShippingGateway = createFakeShippingGateway()) {
  const onDiscardAnswer = vi.fn()
  const rendered = await renderShipping(<ShippingScreen />, {
    shippingGateway,
    onDiscardAnswer,
  })
  await screen.findByRole('button', { name: 'Salvar' })
  return { ...rendered, onDiscardAnswer }
}

const group = (name: string) => screen.getByRole('group', { name })
const field = (label: string, scope: HTMLElement = document.body) =>
  within(scope).getByLabelText<HTMLInputElement>(label)
const button = (name: string, scope: HTMLElement = document.body) =>
  within(scope).getByRole<HTMLButtonElement>('button', { name })
const save = (user: UserEvent) => user.click(button('Salvar'))
const retype = async (user: UserEvent, input: HTMLInputElement, text: string) => {
  await user.clear(input)
  if (text) await user.type(input, text)
}
const describedBy = (input: HTMLElement) =>
  (input.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ')

const twoRegions = settings({
  regions: [
    region(),
    region({ name: 'Interior', postalCodeStart: '13000000', postalCodeEnd: '13999999' }),
  ],
})

async function fillRegion(user: UserEvent) {
  await user.click(button('Adicionar região'))
  const created = group('Região 1')
  await user.type(
    field('Nome', within(created).getByRole('group', { name: 'Modalidade 1' })),
    'Padrão',
  )
  await user.type(within(created).getAllByLabelText('Nome')[0], 'Capital')
  await user.type(field('CEP inicial', created), '01000-000')
  await user.type(field('CEP final', created), '01999999')
  await user.type(field('Tarifa (R$)', created), '15')
  await user.type(field('Prazo mínimo (dias)', created), '2')
  await user.type(field('Prazo máximo (dias)', created), '4')
}

describe('ShippingSettingsForm — edição', () => {
  it('envia a configuração inteira num único PUT e mostra a resposta', async () => {
    const shippingGateway = createFakeShippingGateway({
      getSettings: shippingOk(neverSaved()),
      replaceSettings: shippingOk(settings({ version: 2, preparationDays: 3 })),
    })
    const { user } = await render(shippingGateway)
    await retype(user, field('Dias de preparo'), '2')
    await fillRegion(user)
    await save(user)
    expect(await screen.findByText('Frete salvo.')).toBeTruthy()
    expect(shippingGateway.calls.replaceSettings).toEqual([
      {
        preparation_days: 2,
        regions: [
          {
            name: 'Capital',
            postal_code_start: '01000000',
            postal_code_end: '01999999',
            methods: [
              {
                name: 'Padrão',
                fee: { amount: '15', currency: 'BRL' },
                free_shipping_min_subtotal: null,
                transit_min_days: 2,
                transit_max_days: 4,
              },
            ],
          },
        ],
      },
    ])
    expect(field('Dias de preparo').value).toBe('3')
    expect(field('Tarifa (R$)').value).toBe('15,00')
    expect(field('CEP final').value).toBe('01999-999')
  })

  it('acrescenta e remove modalidades, sem remover a última, até 5', async () => {
    const { user } = await render()
    const first = group('Região 1')
    expect(within(first).queryByRole('button', { name: 'Remover modalidade' })).toBeNull()
    for (let i = 0; i < 4; i++) await user.click(button('Adicionar modalidade', first))
    expect(within(first).getAllByRole('group')).toHaveLength(5)
    expect(button('Adicionar modalidade', first).disabled).toBe(true)
    await user.click(
      button('Remover modalidade', within(first).getByRole('group', { name: 'Modalidade 2' })),
    )
    expect(within(first).getAllByRole('group')).toHaveLength(4)
    expect(button('Adicionar modalidade', first).disabled).toBe(false)
  })

  it('remove regiões, inclusive a última, e envia sem elas', async () => {
    const shippingGateway = createFakeShippingGateway()
    const { user } = await render(shippingGateway)
    await user.click(button('Remover região'))
    expect(
      screen.getByText('Nenhuma região configurada. A loja pública não entrega em nenhum CEP.'),
    ).toBeTruthy()
    await save(user)
    await screen.findByText('Frete salvo.')
    expect(shippingGateway.calls.replaceSettings).toEqual([{ preparation_days: 2, regions: [] }])
  })

  it('com 200 regiões não acrescenta outra', async () => {
    const regions = Array.from({ length: 200 }, (_, index) =>
      region({
        name: `R${index}`,
        postalCodeStart: String(10_000_000 + index),
        postalCodeEnd: String(10_000_000 + index),
      }),
    )
    // Consultas por texto: por papel, o jsdom fica lento demais com mais de mil campos.
    await renderShipping(<ShippingScreen />, {
      shippingGateway: createFakeShippingGateway({
        getSettings: shippingOk(settings({ regions })),
      }),
    })
    const add = await screen.findByText('Adicionar região', undefined, { timeout: 10_000 })
    expect(add.closest('button')?.disabled).toBe(true)
  }, 30_000)

  it('bloqueia o botão durante o envio', async () => {
    const pending = deferred<Result<ShippingSettings>>()
    const shippingGateway = createFakeShippingGateway({ replaceSettings: () => pending.promise })
    const { user } = await render(shippingGateway)
    await user.dblClick(button('Salvar'))
    expect(button('Salvar').disabled).toBe(true)
    expect(button('Salvar').getAttribute('aria-busy')).toBe('true')
    expect(field('Dias de preparo').matches(':disabled')).toBe(true)
    expect(shippingGateway.calls.replaceSettings).toHaveLength(1)
    await act(async () => pending.resolve(shippingOk(settings())))
    expect(button('Salvar').disabled).toBe(false)
  })
})

describe('ShippingSettingsForm — validação', () => {
  it('marca os campos, resume, foca o primeiro inválido e não envia', async () => {
    const shippingGateway = createFakeShippingGateway()
    const { user } = await render(shippingGateway)
    await retype(user, field('Prazo mínimo (dias)'), '9')
    await retype(user, field('Tarifa (R$)'), '1,234')
    await retype(user, field('CEP inicial'), '0100000')
    await save(user)
    expect(screen.getByRole('alert').textContent).toBe('Corrija os campos destacados.')
    for (const label of [
      'CEP inicial',
      'Tarifa (R$)',
      'Prazo mínimo (dias)',
      'Prazo máximo (dias)',
    ]) {
      expect(field(label).getAttribute('aria-invalid')).toBe('true')
    }
    expect(describedBy(field('CEP inicial'))).toContain('Use um CEP com 8 dígitos.')
    expect(describedBy(field('Tarifa (R$)'))).toContain('Use até duas casas decimais.')
    expect(describedBy(field('Prazo mínimo (dias)'))).toContain(
      'O prazo mínimo deve ser menor ou igual ao máximo.',
    )
    expect(document.activeElement).toBe(field('CEP inicial'))
    expect(shippingGateway.calls.replaceSettings).toEqual([])
  })

  it('aponta a sobreposição nos campos das duas regiões, citando a outra', async () => {
    const shippingGateway = createFakeShippingGateway({ getSettings: shippingOk(twoRegions) })
    const { user } = await render(shippingGateway)
    await retype(user, field('CEP inicial', group('Região 2')), '01999-999')
    await save(user)
    for (const [name, other] of [
      ['Região 1', 'Interior'],
      ['Região 2', 'Capital'],
    ]) {
      for (const label of ['CEP inicial', 'CEP final']) {
        const input = field(label, group(name))
        expect(input.getAttribute('aria-invalid')).toBe('true')
        expect(describedBy(input)).toContain(`A faixa se sobrepõe à da região ${other}.`)
      }
    }
    expect(shippingGateway.calls.replaceSettings).toEqual([])
    await retype(user, field('CEP inicial', group('Região 2')), '13000-000')
    expect(screen.queryByText(/A faixa se sobrepõe/)).toBeNull()
  })

  it.each([
    [
      shippingFail('validation', 'shipping_regions_overlap'),
      'Há faixas de CEP sobrepostas. Confira as regiões e tente de novo.',
    ],
    [
      shippingFail('validation'),
      'O servidor recusou a configuração. Confira os valores e tente de novo.',
    ],
    [
      shippingFail('validation', 'payload_too_large'),
      'A configuração é grande demais para ser salva.',
    ],
    [shippingFail('unavailable'), 'Serviço indisponível. Tente novamente em instantes.'],
  ])('recusa do servidor preserva o digitado (%#)', async (result, text) => {
    const { user } = await render(createFakeShippingGateway({ replaceSettings: result }))
    await retype(user, field('Tarifa (R$)'), '99,90')
    await save(user)
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(field('Tarifa (R$)').value).toBe('99,90')
    expect(screen.queryByText('Frete salvo.')).toBeNull()
  })

  it('403 que retira a gestão mantém o formulário e a mensagem, sem permitir salvar', async () => {
    const shippingGateway = createFakeShippingGateway({
      replaceSettings: shippingFail('forbidden'),
    })
    const { user, gateway } = await render(shippingGateway)
    const demoted = buildIdentity({
      activeTenantId: 'tenant-a',
      memberships: [membership({ permissions: ['shipping.read'] })],
    })
    gateway.respond('getIdentity', ok(demoted))
    await retype(user, field('Tarifa (R$)'), '99,90')
    await save(user)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Você não tem permissão para esta ação.',
    )
    expect(field('Tarifa (R$)').value).toBe('99,90')
    expect(button('Salvar').disabled).toBe(true)
  })
})

describe('ShippingSettingsForm — alterações não salvas', () => {
  const leave = (user: UserEvent) => user.click(button('Sair da página'))
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true })
    fireEvent(window, event)
    return event.defaultPrevented
  }

  it('sem alteração: nada a confirmar nem aviso do navegador', async () => {
    const { user, onDiscardAnswer } = await render()
    expect(unload()).toBe(false)
    await leave(user)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onDiscardAnswer).toHaveBeenCalledWith(true)
  })

  it('com alteração: confirma e avisa; desfazer ou salvar desliga', async () => {
    const { user } = await render(
      createFakeShippingGateway({
        replaceSettings: shippingOk(settings({ regions: [region({ methods: [method()] })] })),
      }),
    )
    await retype(user, field('Dias de preparo'), '5')
    expect(unload()).toBe(true)
    await leave(user)
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect(field('Dias de preparo').value).toBe('5')
    await retype(user, field('Dias de preparo'), '2')
    expect(unload()).toBe(false)
    await retype(user, field('Dias de preparo'), '5')
    await save(user)
    await screen.findByText('Frete salvo.')
    expect(unload()).toBe(false)
  })

  it('explica a regra do mínimo para frete grátis', async () => {
    await render()
    const input = screen.getAllByLabelText('Frete grátis a partir de (R$)')[0]
    const help = document.getElementById(input.getAttribute('aria-describedby')!)
    expect(help?.textContent).toMatch(/maior ou igual/)
    expect(help?.textContent).toMatch(/preencha 400,01 em cada modalidade de cada região/)
  })

  it('durante a troca de loja não há campos nem "Salvar" habilitados', async () => {
    const { store, gateway, shippingGateway } = await render()
    gateway.respond('selectTenant', () => deferred<never>().promise)
    await switchStore(store)
    for (const element of [
      ...screen.queryAllByRole('textbox'),
      ...screen.queryAllByRole('button', { name: 'Salvar' }),
    ]) {
      expect(element.matches(':disabled')).toBe(true)
    }
    expect(shippingGateway.calls.replaceSettings).toEqual([])
  })
})
