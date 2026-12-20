// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeSpecificationGateway,
  failResult,
  NEW_VERSION_ID,
  okResult,
  VARIANT_ID,
  VERSION_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion } from '../domain/specification'
import { CreateVersionDialog } from './CreateVersionDialog'
import { MANAGE, renderEngineering } from './testing/renderEngineering'

afterEach(cleanup)

function setup(
  gateway = createFakeSpecificationGateway(),
  props: Partial<Parameters<typeof CreateVersionDialog>[0]> = {},
) {
  const onClose = vi.fn()
  const onCreated = vi.fn()
  const onRefresh = vi.fn()
  return renderEngineering(
    <CreateVersionDialog
      variantId={VARIANT_ID}
      sourceVersionId={null}
      title="Novo rascunho vazio"
      onClose={onClose}
      onCreated={onCreated}
      onRefresh={onRefresh}
      {...props}
    />,
    { specificationGateway: gateway, permissions: MANAGE },
  ).then((rendered) => ({ ...rendered, onClose, onCreated, onRefresh }))
}

const create = () => screen.getByRole('button', { name: 'Criar rascunho' })
const notes = () => screen.getByRole('textbox', { name: /Observação/ })

describe('CreateVersionDialog — criação', () => {
  it('"Criar rascunho" envia uma criação com chave, sem origem e sem observação', async () => {
    const gateway = createFakeSpecificationGateway()
    const { user, onCreated } = await setup(gateway)
    expect(screen.getByRole('dialog', { name: 'Novo rascunho vazio' })).toBeTruthy()
    await user.click(create())
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(NEW_VERSION_ID))
    expect(gateway.calls.createVersion).toEqual([
      [VARIANT_ID, 'chave-1', { sourceVersionId: null, notes: null }],
    ])
  })

  it('revisão envia o source_version_id e a observação sem espaços nas pontas', async () => {
    const gateway = createFakeSpecificationGateway()
    const { user } = await setup(gateway, {
      sourceVersionId: VERSION_ID,
      title: 'Criar revisão',
    })
    await user.type(notes(), '  Tecido novo  ')
    await user.click(create())
    await waitFor(() => expect(gateway.calls.createVersion).toHaveLength(1))
    expect(gateway.calls.createVersion[0][2]).toEqual({
      sourceVersionId: VERSION_ID,
      notes: 'Tecido novo',
    })
  })

  it('observação só com espaços é enviada como null', async () => {
    const gateway = createFakeSpecificationGateway()
    const { user } = await setup(gateway)
    await user.type(notes(), '   ')
    await user.click(create())
    await waitFor(() => expect(gateway.calls.createVersion).toHaveLength(1))
    expect(gateway.calls.createVersion[0][2].notes).toBeNull()
  })

  it('a observação é limitada a 1.000 caracteres no campo', async () => {
    await setup()
    expect(notes().getAttribute('maxlength')).toBe('1000')
  })

  it('duplo clique envia uma única vez', async () => {
    const pending = deferred<Result<SpecificationVersion>>()
    const gateway = createFakeSpecificationGateway({ createVersion: () => pending.promise })
    const { user } = await setup(gateway)
    await user.dblClick(create())
    expect(gateway.calls.createVersion).toHaveLength(1)
    expect(screen.getByRole('form').getAttribute('aria-busy')).toBe('true')
    pending.resolve(okResult(version({ id: NEW_VERSION_ID })))
  })
})

describe('CreateVersionDialog — resultado incerto e chave', () => {
  it('mostra "Tentar de novo" e reenvia com a mesma chave e o mesmo corpo', async () => {
    const gateway = createFakeSpecificationGateway({ createVersion: failResult('network') })
    const { user, onCreated } = await setup(gateway)
    await user.type(notes(), 'Obs')
    await user.click(create())
    expect((await screen.findByRole('alert')).textContent).toMatch(/mesma chave/)
    gateway.respond('createVersion', okResult(version({ id: NEW_VERSION_ID })))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(NEW_VERSION_ID))
    const [first, second] = gateway.calls.createVersion
    expect(second[1]).toBe(first[1])
    expect(second[2]).toEqual(first[2])
  })

  it('mudar a observação depois de uma falha gera chave nova', async () => {
    const gateway = createFakeSpecificationGateway({ createVersion: failResult('unexpected') })
    const { user } = await setup(gateway)
    await user.click(create())
    await screen.findByRole('alert')
    await user.type(notes(), 'Outra')
    await user.click(create())
    await waitFor(() => expect(gateway.calls.createVersion).toHaveLength(2))
    expect(gateway.calls.createVersion[1][1]).not.toBe(gateway.calls.createVersion[0][1])
  })

  it('idempotency_key_reused descarta a chave: a próxima tentativa usa outra', async () => {
    const gateway = createFakeSpecificationGateway({
      createVersion: failResult('conflict', 'idempotency_key_reused'),
    })
    const { user, onRefresh } = await setup(gateway)
    await user.click(create())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Este pedido já foi usado. Confira a lista de versões e tente de novo.',
    )
    expect(onRefresh).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
    await user.click(create())
    await waitFor(() => expect(gateway.calls.createVersion).toHaveLength(2))
    expect(gateway.calls.createVersion[1][1]).not.toBe(gateway.calls.createVersion[0][1])
  })

  it.each([
    ['draft_already_exists', 'Já existe um rascunho aberto.'],
    ['archived_variant', 'Variante arquivada não recebe nova versão nem aprovação.'],
  ] as const)('%s: mensagem própria e recarga da lista', async (reason, text) => {
    const gateway = createFakeSpecificationGateway({
      createVersion: failResult('conflict', reason),
    })
    const { user, onRefresh, onCreated } = await setup(gateway)
    await user.click(create())
    expect((await screen.findByRole('alert')).textContent).toBe(text)
    expect(onRefresh).toHaveBeenCalled()
    expect(onCreated).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('404 da origem: mensagem própria', async () => {
    const gateway = createFakeSpecificationGateway({ createVersion: failResult('not_found') })
    const { user } = await setup(gateway, { sourceVersionId: VERSION_ID })
    await user.click(create())
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Material, centro, máquina ou versão de origem não está disponível.',
    )
  })
})

describe('CreateVersionDialog — fechar', () => {
  it('sem dados fecha direto', async () => {
    const { user, onClose } = await setup()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('com observação digitada pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await user.type(notes(), 'Algo')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('sem engineering.manage nada é enviado', async () => {
    const gateway = createFakeSpecificationGateway()
    const onCreated = vi.fn()
    const { user } = await renderEngineering(
      <CreateVersionDialog
        variantId={VARIANT_ID}
        sourceVersionId={null}
        title="Novo rascunho vazio"
        onClose={vi.fn()}
        onCreated={onCreated}
        onRefresh={vi.fn()}
      />,
      { specificationGateway: gateway, permissions: ['catalog.products.read', 'engineering.read'] },
    )
    expect(create().hasAttribute('disabled')).toBe(true)
    await user.click(create())
    expect(gateway.calls.createVersion).toHaveLength(0)
  })
})
