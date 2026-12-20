// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyContent, okResult, VERSION_ID } from '../application/testing/fakeSpecificationGateway'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import {
  ALL,
  MANAGE,
  PRODUCT_ID,
  READ,
  renderEngineering,
  resetNavigation,
  VARIANT_ID,
  type EngineeringNavigation,
} from './testing/renderEngineering'
import { draftVersion, versionScreenGateways } from './testing/versionScreenFixtures'

const navigation = vi.hoisted((): EngineeringNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { versaoId: VERSION_ID }))
afterEach(cleanup)

async function render(permissions = ALL) {
  const gateways = versionScreenGateways({ open: draftVersion })
  gateways.specificationGateway.respond('replaceContent', (id, request) => {
    const saved = applyContent({ ...draftVersion, id }, request)
    gateways.server.open = { ...saved, revision: request.revision + 1 }
    return okResult(gateways.server.open)
  })
  const rendered = await renderEngineering(<SpecificationVersionScreen />, {
    ...gateways,
    permissions,
  })
  await screen.findByRole('heading', { name: 'Versão 2' })
  return { ...rendered, ...gateways }
}

const confirmDialog = (name: RegExp | string) => screen.findByRole('dialog', { name })

describe('SpecificationVersionScreen — rascunho', () => {
  it('mostra as ações de edição ao gestor e nenhuma ao leitor', async () => {
    await render(MANAGE)
    expect(screen.getByRole('button', { name: 'Editar observação' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Excluir rascunho' })).toBeTruthy()
    cleanup()
    await render(READ)
    for (const name of [/Adicionar/, /Editar/, /Remover/, /Aprovar/, /Excluir/]) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
  })

  it('adicionar item e operação ficam desabilitados sem leitura de materiais e de recursos', async () => {
    await render(MANAGE)
    expect(
      (screen.getByRole('button', { name: 'Adicionar item' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(
      (screen.getByRole('button', { name: 'Adicionar operação' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(screen.queryByRole('button', { name: /Editar Tecido/ })).toBeNull()
  })

  it('com permissões completas oferece adicionar, editar e remover por linha', async () => {
    await render()
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Adicionar item' }) as HTMLButtonElement).disabled,
      ).toBe(false),
    )
    expect(screen.getByRole('button', { name: 'Editar Tecido algodão' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remover Tecido algodão' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Editar operação Corte' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remover operação Corte' })).toBeTruthy()
  })

  it('"Editar observação" salva na hora e mostra "Ficha salva."', async () => {
    const { user, specificationGateway } = await render()
    await user.click(screen.getByRole('button', { name: 'Editar observação' }))
    const dialog = await confirmDialog('Editar observação')
    const field = within(dialog).getByRole('textbox', { name: 'Observação' })
    await user.clear(field)
    await user.type(field, 'Nova')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(specificationGateway.calls.replaceContent[0][1]).toMatchObject({
      revision: 3,
      notes: 'Nova',
    })
    expect(screen.getByText('Ficha salva.')).toBeTruthy()
    expect(screen.getByText('Nova')).toBeTruthy()
  })

  it('remover item pede confirmação e envia o conteúdo sem a linha', async () => {
    const { user, specificationGateway } = await render()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remover Tecido algodão' })).toBeTruthy(),
    )
    await user.click(screen.getByRole('button', { name: 'Remover Tecido algodão' }))
    const dialog = await confirmDialog('Remover Tecido algodão da ficha?')
    expect(specificationGateway.calls.replaceContent).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }))
    await waitFor(() => expect(specificationGateway.calls.replaceContent).toHaveLength(1))
    expect(specificationGateway.calls.replaceContent[0][1].items).toEqual([])
    expect(specificationGateway.calls.replaceContent[0][1].operations).toHaveLength(1)
    expect(await screen.findByText('Nenhum item.')).toBeTruthy()
    expect(screen.getByText('Ficha salva.')).toBeTruthy()
  })

  it('remover operação pede confirmação', async () => {
    const { user, specificationGateway } = await render()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remover operação Corte' })).toBeTruthy(),
    )
    await user.click(screen.getByRole('button', { name: 'Remover operação Corte' }))
    const dialog = await confirmDialog('Remover a operação Corte da ficha?')
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }))
    await waitFor(() => expect(specificationGateway.calls.replaceContent).toHaveLength(1))
    expect(specificationGateway.calls.replaceContent[0][1].operations).toEqual([])
    expect(await screen.findByText('Nenhuma operação.')).toBeTruthy()
  })

  it('cancelar a remoção não envia nada', async () => {
    const { user, specificationGateway } = await render()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remover Tecido algodão' })).toBeTruthy(),
    )
    await user.click(screen.getByRole('button', { name: 'Remover Tecido algodão' }))
    const dialog = await confirmDialog('Remover Tecido algodão da ficha?')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(specificationGateway.calls.replaceContent).toHaveLength(0)
  })

  it('"Adicionar item" abre o diálogo de item', async () => {
    const { user } = await render()
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Adicionar item' }) as HTMLButtonElement).disabled,
      ).toBe(false),
    )
    await user.click(screen.getByRole('button', { name: 'Adicionar item' }))
    expect(await screen.findByRole('dialog', { name: 'Adicionar item' })).toBeTruthy()
  })

  it('"Excluir rascunho" confirma, exclui e volta à ficha com o aviso', async () => {
    const { user, specificationGateway } = await render()
    await user.click(screen.getByRole('button', { name: 'Excluir rascunho' }))
    const dialog = await confirmDialog('Excluir rascunho')
    expect(specificationGateway.calls.deleteDraft).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Excluir rascunho' }))
    await waitFor(() => expect(specificationGateway.calls.deleteDraft).toEqual([[VERSION_ID]]))
    await waitFor(() =>
      expect(navigation.router.push).toHaveBeenCalledWith(
        `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica`,
      ),
    )
  })
})
