// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { failResult, okResult, VERSION_ID } from '../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion } from '../domain/specification'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import {
  ALL,
  PRODUCT_ID,
  READ,
  renderEngineering,
  resetNavigation,
  VARIANT_ID,
  type EngineeringNavigation,
} from './testing/renderEngineering'
import {
  approvedVersion,
  draftVersion,
  obsoleteVersion,
  versionScreenGateways,
} from './testing/versionScreenFixtures'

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

async function render(
  open: SpecificationVersion,
  {
    current = null,
    permissions = ALL,
  }: { current?: SpecificationVersion | null; permissions?: string[] } = {},
) {
  const gateways = versionScreenGateways({ open, current })
  const rendered = await renderEngineering(<SpecificationVersionScreen />, {
    ...gateways,
    permissions,
  })
  await screen.findByRole('heading', { name: /Versão 2/ })
  return { ...rendered, ...gateways }
}

describe('SpecificationVersionScreen — aprovar', () => {
  it('confirma, aprova e passa a vigente sem ações de edição', async () => {
    const { user, specificationGateway, server } = await render(draftVersion)
    await user.click(screen.getByRole('button', { name: 'Aprovar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aprovar versão' })
    expect(
      within(dialog).getByText(
        'Aprovar a versão 2? Ela passará a ser a vigente e a versão vigente atual ficará obsoleta.',
      ),
    ).toBeTruthy()
    expect(within(dialog).getByText('Número de edição do conteúdo salvo: 3')).toBeTruthy()
    expect(specificationGateway.calls.approve).toHaveLength(0)
    specificationGateway.respond('approve', () => {
      server.open = approvedVersion
      server.current = approvedVersion
      return okResult(approvedVersion)
    })
    await user.click(within(dialog).getByRole('button', { name: 'Aprovar' }))
    await waitFor(() => expect(specificationGateway.calls.approve).toEqual([[VERSION_ID, 3]]))
    expect(await screen.findByText('Aprovada — vigente')).toBeTruthy()
    expect(screen.getByText('Versão aprovada.')).toBeTruthy()
    for (const name of [/Adicionar/, /Editar/, /Remover/, /Aprovar$/, /Excluir/]) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
    expect(screen.getByRole('button', { name: 'Tornar obsoleta' })).toBeTruthy()
  })

  it.each([
    [
      'incomplete_specification',
      'Para aprovar, a versão precisa de ao menos um item e uma operação.',
    ],
    ['archived_variant', 'Variante arquivada não recebe nova versão nem aprovação.'],
    ['unit_not_allowed', 'Esta unidade não é permitida para o material.'],
    ['machine_work_center_mismatch', 'A máquina não pertence ao centro de trabalho da operação.'],
  ] as const)('recusa %s mostra a mensagem e mantém o rascunho editável', async (reason, text) => {
    const { user, specificationGateway } = await render(draftVersion)
    specificationGateway.respond('approve', failResult('conflict', reason))
    await user.click(screen.getByRole('button', { name: 'Aprovar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aprovar versão' })
    await user.click(within(dialog).getByRole('button', { name: 'Aprovar' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe(text)
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: 'Editar observação' })).toBeTruthy()
    expect(screen.getByText('Rascunho')).toBeTruthy()
  })

  it('inactive_reference mostra o texto próprio em português', async () => {
    const { user, specificationGateway } = await render(draftVersion)
    specificationGateway.respond('approve', failResult('validation', 'inactive_reference'))
    await user.click(screen.getByRole('button', { name: 'Aprovar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aprovar versão' })
    await user.click(within(dialog).getByRole('button', { name: 'Aprovar' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo.',
    )
  })

  it('stale_revision oferece "Recarregar versão", que busca a versão de novo', async () => {
    const { user, specificationGateway } = await render(draftVersion)
    specificationGateway.respond('approve', failResult('conflict', 'stale_revision'))
    await user.click(screen.getByRole('button', { name: 'Aprovar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aprovar versão' })
    await user.click(within(dialog).getByRole('button', { name: 'Aprovar' }))
    await within(dialog).findByRole('alert')
    const before = specificationGateway.calls.getVersion.length
    await user.click(within(dialog).getByRole('button', { name: 'Recarregar versão' }))
    await waitFor(() => expect(specificationGateway.calls.getVersion.length).toBe(before + 1))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(specificationGateway.calls.approve).toHaveLength(1)
  })

  it('duplo clique envia a aprovação uma vez só', async () => {
    const pending = deferred<Result<SpecificationVersion>>()
    const { user, specificationGateway } = await render(draftVersion)
    specificationGateway.respond('approve', () => pending.promise)
    await user.click(screen.getByRole('button', { name: 'Aprovar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aprovar versão' })
    await user.dblClick(within(dialog).getByRole('button', { name: 'Aprovar' }))
    expect(specificationGateway.calls.approve).toHaveLength(1)
    pending.resolve(okResult(approvedVersion))
  })

  it('resposta idempotente (já aprovada em outra aba) só atualiza a página', async () => {
    const { user, specificationGateway, server } = await render(draftVersion)
    specificationGateway.respond('approve', () => {
      server.open = approvedVersion
      server.current = approvedVersion
      return okResult(approvedVersion)
    })
    await user.click(screen.getByRole('button', { name: 'Aprovar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Aprovar versão' })
    const lists = specificationGateway.calls.listVersions.length
    await user.click(within(dialog).getByRole('button', { name: 'Aprovar' }))
    expect(await screen.findByText('Aprovada — vigente')).toBeTruthy()
    await waitFor(() =>
      expect(specificationGateway.calls.listVersions.length).toBeGreaterThan(lists),
    )
  })
})

describe('SpecificationVersionScreen — variante arquivada', () => {
  it('o rascunho continua editável e excluível, mas sem "Aprovar"', async () => {
    const gateways = versionScreenGateways({ open: draftVersion })
    await renderEngineering(<SpecificationVersionScreen />, {
      ...gateways,
      permissions: ALL,
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: VARIANT_ID, productId: PRODUCT_ID, status: 'archived' })]),
      }),
    })
    await screen.findByRole('button', { name: 'Editar observação' })
    expect(screen.getByRole('button', { name: 'Excluir rascunho' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull()
    expect(screen.getByText('Variante arquivada não recebe aprovação.')).toBeTruthy()
  })
})

describe('SpecificationVersionScreen — tornar obsoleta', () => {
  it('só a vigente oferece "Tornar obsoleta", com confirmação', async () => {
    const { user, specificationGateway, server } = await render(approvedVersion, {
      current: approvedVersion,
    })
    await user.click(await screen.findByRole('button', { name: 'Tornar obsoleta' }))
    const dialog = await screen.findByRole('dialog', { name: 'Tornar obsoleta' })
    expect(
      within(dialog).getByText(
        'A variante ficará sem ficha técnica vigente e continuará podendo ser vendida.',
      ),
    ).toBeTruthy()
    expect(specificationGateway.calls.obsolete).toHaveLength(0)
    specificationGateway.respond('obsolete', () => {
      server.open = obsoleteVersion
      server.current = null
      return okResult(obsoleteVersion)
    })
    await user.click(within(dialog).getByRole('button', { name: 'Tornar obsoleta' }))
    await waitFor(() => expect(specificationGateway.calls.obsolete).toEqual([[VERSION_ID]]))
    expect(await screen.findByText('Obsoleta')).toBeTruthy()
    expect(screen.getByText('Versão tornada obsoleta.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Tornar obsoleta' })).toBeNull()
  })

  it('aprovada que não é a vigente e obsoleta não oferecem "Tornar obsoleta"', async () => {
    await render(approvedVersion, {
      current: { ...approvedVersion, id: 'cccccccc-0000-4000-8000-000000000009' },
    })
    await screen.findByText('Aprovada')
    expect(screen.queryByRole('button', { name: 'Tornar obsoleta' })).toBeNull()
    cleanup()
    await render(obsoleteVersion)
    await screen.findByText('Obsoleta')
    expect(screen.queryByRole('button', { name: 'Tornar obsoleta' })).toBeNull()
  })

  it('recusa invalid_transition mostra a mensagem com "Recarregar versão"', async () => {
    const { user, specificationGateway } = await render(approvedVersion, {
      current: approvedVersion,
    })
    specificationGateway.respond('obsolete', failResult('conflict', 'invalid_transition'))
    await user.click(await screen.findByRole('button', { name: 'Tornar obsoleta' }))
    const dialog = await screen.findByRole('dialog', { name: 'Tornar obsoleta' })
    await user.click(within(dialog).getByRole('button', { name: 'Tornar obsoleta' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Esta versão não está mais em rascunho. Recarregue para ver o estado atual.',
    )
    expect(within(dialog).getByRole('button', { name: 'Recarregar versão' })).toBeTruthy()
  })

  it('o leitor não vê aprovar nem tornar obsoleta', async () => {
    await render(approvedVersion, { current: approvedVersion, permissions: READ })
    await screen.findByText('Aprovada — vigente')
    expect(screen.queryByRole('button', { name: /Tornar obsoleta|Criar revisão/ })).toBeNull()
  })
})
