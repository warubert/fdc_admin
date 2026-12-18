// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { variant } from '../../catalog/application/testing/fakeVariantGateway'
import { renderProducts } from '../../catalog/ui/testing/renderProducts'
import {
  buildIdentity,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded } from '../../identity/state/events'
import type { Result } from '../application/ports'
import {
  createFakePriceGateway,
  variantPrice,
  type FakePriceResponses,
} from '../application/testing/fakePriceGateway'
import { PriceFormDialog } from './PriceFormDialog'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

const target = variant({ id: 'v1', sku: 'CAM-AZUL-M' })

async function setup(amount: string | null = null, responses: Partial<FakePriceResponses> = {}) {
  const priceGateway = createFakePriceGateway({
    get: okResult(variantPrice({ variantId: 'v1', amount: '1.00' })),
    ...responses,
  })
  const handlers = { onClose: vi.fn(), onSaved: vi.fn(), onUnavailable: vi.fn() }
  const rendered = await renderProducts(
    <PriceFormDialog variant={target} amount={amount} {...handlers} />,
    { priceGateway },
  )
  return { ...rendered, ...handlers }
}

const field = () => screen.getByRole('textbox', { name: 'Preço (R$)' }) as HTMLInputElement
const save = () => screen.getByRole('button', { name: 'Salvar preço' }) as HTMLButtonElement
type Setup = Awaited<ReturnType<typeof setup>>

async function typeAndSave(user: Setup['user'], text: string) {
  await user.clear(field())
  await user.type(field(), text)
  await user.click(save())
}

describe('PriceFormDialog — abertura', () => {
  it('sem preço: "Definir preço", campo vazio, com foco, dica e SKU', async () => {
    await setup(null)
    expect(screen.getByRole('dialog', { name: 'Definir preço' })).toBeTruthy()
    expect(screen.getByText(/CAM-AZUL-M/)).toBeTruthy()
    expect(field().value).toBe('')
    expect(document.activeElement).toBe(field())
    expect(field().getAttribute('inputmode')).toBe('decimal')
    expect(field().getAttribute('autocomplete')).toBe('off')
    expect(screen.getByText('Use vírgula para os centavos. Ex.: 129,90')).toBeTruthy()
  })

  it('com preço: "Alterar preço" com o valor atual no formato brasileiro', async () => {
    await setup('129.90')
    expect(screen.getByRole('dialog', { name: 'Alterar preço' })).toBeTruthy()
    expect(field().value).toBe('129,90')
  })
})

describe('PriceFormDialog — validação local', () => {
  it.each([
    ['', 'Informe o preço.'],
    ['-5', 'O preço não pode ser negativo.'],
    ['10,999', 'Use no máximo duas casas decimais.'],
    ['1234567890123', 'Valor acima do permitido (até 12 dígitos antes da vírgula).'],
    ['abc', 'Valor inválido. Ex.: 129,90 ou 1.234,56.'],
  ])('%j bloqueia o envio com "%s"', async (text, message) => {
    const { user, priceGateway } = await setup()
    if (text) await user.type(field(), text)
    await user.click(save())
    const error = screen.getByText(message)
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(field().getAttribute('aria-describedby')).toContain(error.id)
    expect(document.activeElement).toBe(field())
    expect(priceGateway.calls.set).toHaveLength(0)
  })
})

describe('PriceFormDialog — envio', () => {
  it('normaliza "1.234,5" e envia "1234.5" uma única vez', async () => {
    const { user, priceGateway, onSaved } = await setup()
    await typeAndSave(user, '1.234,5')
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(priceGateway.calls.set).toEqual([{ variantId: 'v1', amount: '1234.5' }])
  })

  it('duplo clique e Enter durante o envio não duplicam, e o formulário fica ocupado', async () => {
    const pending = deferred<Result<void>>()
    const { user, priceGateway } = await setup(null, { set: () => pending.promise })
    await user.type(field(), '10')
    await user.dblClick(save())
    await user.type(field(), '{Enter}')
    expect(save().disabled).toBe(true)
    // Durante o envio o campo e as ações ficam bloqueados (FR-015).
    expect(field().readOnly).toBe(true)
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(document.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
    expect(priceGateway.calls.set).toHaveLength(1)
    await act(async () => pending.resolve(okResult(undefined)))
  })

  it('sem alteração em "Alterar preço" fecha sem enviar', async () => {
    const { user, priceGateway, onClose, onSaved } = await setup('129.90')
    await user.click(save())
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onSaved).not.toHaveBeenCalled()
    expect(priceGateway.calls.set).toHaveLength(0)
  })
})

describe('PriceFormDialog — zero', () => {
  it.each(['0', '0,00', 'R$ 0'])('"%s" pede confirmação antes de enviar', async (text) => {
    const { user, priceGateway } = await setup()
    await typeAndSave(user, text)
    expect(screen.getByText('A variante ficará com preço R$ 0,00.')).toBeTruthy()
    expect(priceGateway.calls.set).toHaveLength(0)
  })

  it('"Confirmar preço zero" envia "0"', async () => {
    const { user, priceGateway, onSaved } = await setup()
    await typeAndSave(user, '0')
    await user.click(screen.getByRole('button', { name: 'Confirmar preço zero' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(priceGateway.calls.set).toEqual([{ variantId: 'v1', amount: '0' }])
  })

  it('"Voltar" mantém o valor digitado, sem enviar', async () => {
    const { user, priceGateway } = await setup()
    await typeAndSave(user, '0,00')
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(field().value).toBe('0,00')
    expect(screen.queryByText('A variante ficará com preço R$ 0,00.')).toBeNull()
    expect(priceGateway.calls.set).toHaveLength(0)
  })
})

describe('PriceFormDialog — erros do servidor', () => {
  it('422 mostra a mensagem junto do campo e mantém o valor', async () => {
    const { user, priceGateway } = await setup(null, { set: failResult('validation') })
    await typeAndSave(user, '10,5')
    const error = await screen.findByText('O servidor recusou o valor. Verifique o preço.')
    expect(field().value).toBe('10,5')
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(field().getAttribute('aria-describedby')).toContain(error.id)
    expect(priceGateway.calls.set).toHaveLength(1)
  })

  it.each([
    ['forbidden', 'Você não tem permissão para esta ação.'],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.'],
    ['unauthorized', 'Não foi possível confirmar sua sessão. Envie novamente.'],
  ] as const)('%s mostra alerta, mantém o valor e não consulta de novo', async (kind, text) => {
    const { user, priceGateway, onClose } = await setup(null, { set: failResult(kind) })
    await typeAndSave(user, '10,5')
    const alert = await screen.findByText(text)
    expect(alert.getAttribute('role')).toBe('alert')
    expect(field().value).toBe('10,5')
    expect(onClose).not.toHaveBeenCalled()
    expect(priceGateway.calls.set).toHaveLength(1)
    expect(priceGateway.calls.get).toHaveLength(0)
  })

  it.each(['network', 'unexpected'] as const)(
    '%s avisa resultado incerto, não reenvia e consulta o preço da linha',
    async (kind) => {
      const { user, priceGateway } = await setup(null, { set: failResult(kind) })
      await typeAndSave(user, '10,5')
      expect(
        await screen.findByText(
          'Não foi possível confirmar se o preço foi salvo. Confira antes de tentar de novo.',
        ),
      ).toBeTruthy()
      expect(field().value).toBe('10,5')
      expect(priceGateway.calls.set).toHaveLength(1)
      await waitFor(() => expect(priceGateway.calls.get).toHaveLength(1))
      expect(priceGateway.calls.get[0].variantId).toBe('v1')
    },
  )

  it('erro depois da confirmação de zero volta ao campo com a mensagem', async () => {
    const { user } = await setup(null, { set: failResult('unavailable') })
    await typeAndSave(user, '0')
    await user.click(screen.getByRole('button', { name: 'Confirmar preço zero' }))
    expect(await screen.findByText(/Serviço temporariamente indisponível/)).toBeTruthy()
    expect(field().value).toBe('0')
  })

  it('404 delega à página, sem mensagem local', async () => {
    const { user, onUnavailable } = await setup(null, { set: failResult('not_found') })
    await typeAndSave(user, '10')
    await waitFor(() =>
      expect(onUnavailable).toHaveBeenCalledWith('Esta variante não está mais disponível.'),
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('401 com a sessão encerrada não mostra mensagem', async () => {
    let end = () => {}
    const { user, store } = await setup(null, {
      set: () => {
        end()
        return failResult('unauthorized')
      },
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await typeAndSave(user, '10')
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('403 sem escrita mantém o diálogo com o envio desabilitado', async () => {
    const { user, gateway, onClose } = await setup(null, { set: failResult('forbidden') })
    gateway.respond(
      'getIdentity',
      ok(
        buildIdentity({
          activeTenantId: 'tenant-a',
          memberships: [membership({ permissions: ['catalog.products.read'] })],
        }),
      ),
    )
    await typeAndSave(user, '10')
    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    await waitFor(() => expect(save().disabled).toBe(true))
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('PriceFormDialog — alterações não salvas', () => {
  it('com valor alterado, fechar pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await user.type(field(), '5')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('sem alteração, Cancelar fecha direto', async () => {
    const { user, onClose } = await setup('10.00')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })
})
