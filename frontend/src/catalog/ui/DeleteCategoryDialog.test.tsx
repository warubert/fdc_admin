// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded } from '../../identity/state/events'
import type { Result } from '../application/ports'
import {
  category,
  createFakeCategoryGateway,
  failResult,
  type FakeCategoryResponses,
  okResult,
} from '../application/testing/fakeCategoryGateway'
import { DeleteCategoryDialog } from './DeleteCategoryDialog'
import { renderCategories } from './testing/renderCategories'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/categorias',
}))

afterEach(cleanup)

const roupas = category('roupas', 'Roupas')

async function setup(remove?: FakeCategoryResponses['remove']) {
  const categoryGateway = createFakeCategoryGateway(remove ? { remove } : {})
  const props = { onClose: vi.fn(), onDeleted: vi.fn(), onGone: vi.fn(), onRefresh: vi.fn() }
  const rendered = await renderCategories({
    categoryGateway,
    ui: <DeleteCategoryDialog category={roupas} {...props} />,
  })
  return { ...rendered, ...props }
}

const confirm = () => screen.getByRole('button', { name: 'Excluir categoria' }) as HTMLButtonElement
const cancel = () => screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement

describe('DeleteCategoryDialog', () => {
  it('mostra o nome da categoria e foca "Cancelar"', async () => {
    await setup()
    const dialog = screen.getByRole('dialog', { name: 'Excluir categoria' })
    expect(dialog.textContent).toContain('Roupas')
    expect(document.activeElement).toBe(cancel())
  })

  it('cancelar não chama o gateway', async () => {
    const { user, categoryGateway, onClose } = await setup()
    await user.click(cancel())
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(categoryGateway.calls.remove).toHaveLength(0)
  })

  it('confirmar desabilita os botões e um segundo clique não exclui de novo', async () => {
    const pending = deferred<Result<void>>()
    const { user, categoryGateway, onDeleted } = await setup(() => pending.promise)
    await user.click(confirm())
    expect(confirm().disabled).toBe(true)
    expect(cancel().disabled).toBe(true)
    await user.click(confirm())
    expect(categoryGateway.calls.remove).toEqual(['roupas'])
    await act(async () => pending.resolve(okResult(undefined)))
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('409 explica a recusa e mantém o diálogo aberto', async () => {
    const { user, onClose, onDeleted } = await setup(failResult('conflict'))
    await user.click(confirm())
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(
      'Só é possível excluir categorias sem subcategorias e sem produtos associados.',
    )
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
    expect(confirm().disabled).toBe(false)
  })

  it('após uma recusa o foco volta ao botão de confirmar', async () => {
    const { user } = await setup(failResult('conflict'))
    await user.click(confirm())
    await screen.findByRole('alert')
    expect(document.activeElement).toBe(confirm())
  })

  it('404 chama onGone', async () => {
    const { user, onGone } = await setup(failResult('not_found'))
    await user.click(confirm())
    await waitFor(() => expect(onGone).toHaveBeenCalledTimes(1))
  })

  it('403 avisa e recarrega as permissões', async () => {
    const { user, gateway } = await setup(failResult('forbidden'))
    const before = gateway.calls.getIdentity.length
    await user.click(confirm())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Você não tem permissão para esta ação.',
    )
    await waitFor(() => expect(gateway.calls.getIdentity.length).toBe(before + 1))
  })

  it('503 avisa a indisponibilidade', async () => {
    const { user } = await setup(failResult('unavailable'))
    await user.click(confirm())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço temporariamente indisponível. Tente novamente em instantes.',
    )
  })

  it('401 com a sessão ativa pede reenvio', async () => {
    const { user } = await setup(failResult('unauthorized'))
    await user.click(confirm())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível confirmar sua sessão. Envie novamente.',
    )
  })

  it('401 com a sessão encerrada não mostra mensagem', async () => {
    let end = () => {}
    const { user, store } = await setup(() => {
      end()
      return failResult('unauthorized')
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await user.click(confirm())
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each(['network', 'unexpected'] as const)(
    '%s avisa do resultado incerto, pede recarga e não reenvia',
    async (kind) => {
      const { user, categoryGateway, onRefresh } = await setup(failResult(kind))
      await user.click(confirm())
      expect((await screen.findByRole('alert')).textContent).toBe(
        'Não foi possível confirmar se a categoria foi excluída. Confira a lista.',
      )
      expect(onRefresh).toHaveBeenCalledTimes(1)
      expect(categoryGateway.calls.remove).toHaveLength(1)
    },
  )
})
