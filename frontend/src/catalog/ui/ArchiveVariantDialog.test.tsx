// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { failResult, okResult } from '../application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
  type FakeVariantResponses,
} from '../application/testing/fakeVariantGateway'
import type { CatalogErrorKind } from '../domain/category'
import { ArchiveVariantDialog } from './ArchiveVariantDialog'
import { renderProducts } from './testing/renderProducts'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  usePathname: () => '/produtos/p1',
}))

afterEach(cleanup)

async function setup(responses: Partial<FakeVariantResponses> = {}) {
  const variantGateway = createFakeVariantGateway(responses)
  const props = {
    onClose: vi.fn(),
    onArchived: vi.fn(),
    onRefresh: vi.fn(),
    onUnavailable: vi.fn(),
  }
  const rendered = await renderProducts(
    <ArchiveVariantDialog variant={variant({ id: 'v1', sku: 'CAM-AZUL-M' })} {...props} />,
    { variantGateway },
  )
  return { ...rendered, ...props }
}

const confirm = () => screen.getByRole('button', { name: 'Arquivar variante' }) as HTMLButtonElement

describe('ArchiveVariantDialog', () => {
  it('mostra o SKU e os avisos', async () => {
    await setup()
    const dialog = screen.getByRole('dialog', { name: 'Arquivar variante' })
    expect(dialog.textContent).toContain('CAM-AZUL-M')
    expect(dialog.textContent).toContain(
      'Esta ação não pode ser desfeita no painel. O SKU continua reservado e o preço é preservado.',
    )
  })

  it('cancelar não envia', async () => {
    const { user, variantGateway, onClose } = await setup()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(variantGateway.calls.archive).toHaveLength(0)
  })

  it('confirmar arquiva', async () => {
    const { user, variantGateway, onArchived } = await setup()
    await user.click(confirm())
    expect(variantGateway.calls.archive).toEqual(['v1'])
    await waitFor(() => expect(onArchived).toHaveBeenCalledTimes(1))
  })

  it('409 pede arquivar o produto antes e mantém a variante', async () => {
    const { user, onArchived, onRefresh } = await setup({ archive: failResult('conflict') })
    await user.click(confirm())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Esta é a única variante ativa de um produto ativo. Arquive o produto antes.',
    )
    expect(onArchived).not.toHaveBeenCalled()
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it.each([
    ['forbidden', 'Você não tem permissão para esta ação.', false],
    ['network', 'Não foi possível confirmar se a variante foi arquivada. Confira.', true],
  ] as const)('%s mostra a mensagem (recarga=%s)', async (kind, text, reload) => {
    const { user, variantGateway, onRefresh } = await setup({
      archive: failResult(kind as CatalogErrorKind),
    })
    await user.click(confirm())
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(variantGateway.calls.archive).toHaveLength(1)
    expect(onRefresh).toHaveBeenCalledTimes(reload ? 1 : 0)
  })

  it('404 avisa a página com o texto de indisponível, sem mensagem no diálogo', async () => {
    const { user, onUnavailable, onRefresh } = await setup({ archive: failResult('not_found') })
    await user.click(confirm())
    await waitFor(() =>
      expect(onUnavailable).toHaveBeenCalledWith('Esta variante não está mais disponível.'),
    )
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('envia uma única vez enquanto aguarda', async () => {
    const pending = deferred<Result<void>>()
    const { user, variantGateway } = await setup({ archive: () => pending.promise })
    await user.click(confirm())
    expect(confirm().disabled).toBe(true)
    await user.click(confirm())
    expect(variantGateway.calls.archive).toHaveLength(1)
    await act(async () => pending.resolve(okResult(undefined)))
  })
})
