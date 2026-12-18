// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  product,
  type FakeProductResponses,
} from '../application/testing/fakeProductGateway'
import type { CatalogErrorKind } from '../domain/category'
import type { ProductTransition } from '../domain/product'
import { ProductStatusDialog } from './ProductStatusDialog'
import { renderProducts } from './testing/renderProducts'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

const HINT = 'É preciso ao menos uma variante ativa para ativar o produto.'

async function setup(
  transition: ProductTransition,
  responses: Partial<FakeProductResponses> = {},
  activeVariantCount = 1,
) {
  const productGateway = createFakeProductGateway(responses)
  const props = {
    onClose: vi.fn(),
    onDone: vi.fn(),
    onUnavailable: vi.fn(),
    onRefresh: vi.fn(),
    onAddVariant: vi.fn(),
  }
  const target = product({ id: 'p1', name: 'Camiseta básica', activeVariantCount })
  const rendered = await renderProducts(
    <ProductStatusDialog product={target} transition={transition} {...props} />,
    { productGateway },
  )
  return { ...rendered, ...props }
}

const confirm = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

describe('ProductStatusDialog', () => {
  it.each([
    ['activate', 'Ativar produto', 'O produto passa a ficar ativo no catálogo.'],
    ['reactivate', 'Reativar produto', 'O produto passa a ficar ativo no catálogo.'],
    ['archive', 'Arquivar produto', 'O produto deixa de ficar ativo. Você pode reativá-lo depois.'],
  ] as const)('%s: título, nome do produto e texto', async (transition, title, text) => {
    await setup(transition)
    const dialog = screen.getByRole('dialog', { name: title })
    expect(dialog.textContent).toContain('Camiseta básica')
    expect(dialog.textContent).toContain(text)
    expect(confirm(title)).toBeTruthy()
  })

  it('cancelar não chama o gateway', async () => {
    const { user, productGateway, onClose } = await setup('archive')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(productGateway.calls.archive).toHaveLength(0)
  })

  it('ativar confirma e avisa a transição', async () => {
    const { user, productGateway, onDone } = await setup('activate')
    await user.click(confirm('Ativar produto'))
    expect(productGateway.calls.activate).toEqual(['p1'])
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('activate'))
  })

  it('reativar usa a mesma operação de ativação', async () => {
    const { user, productGateway, onDone } = await setup('reactivate')
    await user.click(confirm('Reativar produto'))
    expect(productGateway.calls.activate).toEqual(['p1'])
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('reactivate'))
  })

  it('arquivar confirma', async () => {
    const { user, productGateway, onDone } = await setup('archive')
    await user.click(confirm('Arquivar produto'))
    expect(productGateway.calls.archive).toEqual(['p1'])
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('archive'))
  })

  it('sem variante ativa orienta, sem bloquear a confirmação', async () => {
    const { user, productGateway } = await setup('activate', {}, 0)
    expect(screen.getByText(HINT)).toBeTruthy()
    expect(confirm('Ativar produto').disabled).toBe(false)
    await user.click(confirm('Ativar produto'))
    expect(productGateway.calls.activate).toHaveLength(1)
  })

  it('arquivar não mostra a orientação', async () => {
    await setup('archive', {}, 0)
    expect(screen.queryByText(HINT)).toBeNull()
  })

  it('422 na ativação mostra a mensagem e "Adicionar variante"', async () => {
    const { user, onAddVariant, onDone } = await setup(
      'activate',
      { activate: failResult('validation') },
      0,
    )
    await user.click(confirm('Ativar produto'))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('Para ativar, o produto precisa de ao menos uma variante ativa.')
    await user.click(screen.getByRole('button', { name: 'Adicionar variante' }))
    expect(onAddVariant).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('404 avisa que o produto está indisponível', async () => {
    const { user, onUnavailable } = await setup('archive', { archive: failResult('not_found') })
    await user.click(confirm('Arquivar produto'))
    await waitFor(() => expect(onUnavailable).toHaveBeenCalledTimes(1))
  })

  it.each([
    ['forbidden', 'Você não tem permissão para esta ação.', false],
    ['unavailable', 'Serviço temporariamente indisponível. Tente novamente em instantes.', false],
    [
      'network',
      'Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo.',
      true,
    ],
  ] as const)('%s mostra a mensagem sem reenviar (recarga=%s)', async (kind, text, reload) => {
    const { user, productGateway, onRefresh } = await setup('archive', {
      archive: failResult(kind as CatalogErrorKind),
    })
    await user.click(confirm('Arquivar produto'))
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(productGateway.calls.archive).toHaveLength(1)
    expect(onRefresh).toHaveBeenCalledTimes(reload ? 1 : 0)
  })

  it('envia uma única vez enquanto aguarda', async () => {
    const pending = deferred<Result<void>>()
    const { user, productGateway } = await setup('archive', { archive: () => pending.promise })
    await user.click(confirm('Arquivar produto'))
    expect(confirm('Arquivar produto').disabled).toBe(true)
    await user.click(confirm('Arquivar produto'))
    expect(productGateway.calls.archive).toHaveLength(1)
    await act(async () => pending.resolve(okResult(undefined)))
  })
})
