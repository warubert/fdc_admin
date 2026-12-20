import { describe, expect, it } from 'vitest'
import {
  deferred,
  ok,
  twoTenantIdentity,
} from '../../identity/application/testing/fakeIdentityGateway'
import { handleForbidden, selectTenant } from '../../identity/application/thunks'
import type { ContentRequest } from '../domain/specification'
import type { Result } from './ports'
import {
  approveVersion,
  createVersion,
  deleteDraft,
  issueVersionIdempotencyKey,
  loadCurrentVersion,
  loadVersion,
  loadVersionPage,
  obsoleteVersion,
  replaceSpecificationContent,
} from './specificationThunks'
import {
  createFakeSpecificationGateway,
  failResult,
  okResult,
  paginate,
  summaries,
  VARIANT_ID,
  VERSION_ID,
  version,
} from './testing/fakeSpecificationGateway'
import { setupEngineeringStore } from './testing/engineeringStore'

const setup = (specificationGateway = createFakeSpecificationGateway()) =>
  setupEngineeringStore({ specificationGateway })

const content: ContentRequest = { revision: 3, notes: null, items: [], operations: [] }

describe('consultas', () => {
  it('loadVersionPage envia página de 25, deslocamento e o sinal do escopo', async () => {
    const all = summaries(30)
    const gw = createFakeSpecificationGateway({ listVersions: paginate(all) })
    const { store } = await setup(gw)
    const result = await store.dispatch(loadVersionPage({ variantId: VARIANT_ID, page: 2 }))
    expect(result.payload).toEqual(all.slice(25))
    expect(gw.calls.listVersions[0][0]).toBe(VARIANT_ID)
    expect(gw.calls.listVersions[0][1]).toEqual({ limit: 25, offset: 25 })
    expect(gw.calls.listVersions[0][2]).toBeInstanceOf(AbortSignal)
  })

  it('loadCurrentVersion devolve a versão ou null', async () => {
    const gw = createFakeSpecificationGateway({ getCurrent: okResult(version()) })
    const { store } = await setup(gw)
    const found = await store.dispatch(loadCurrentVersion({ variantId: VARIANT_ID }))
    expect(found.payload).toEqual(version())
    gw.respond('getCurrent', okResult(null))
    const none = await store.dispatch(loadCurrentVersion({ variantId: VARIANT_ID }))
    expect(none.payload).toBeNull()
    expect(loadCurrentVersion.fulfilled.match(none)).toBe(true)
  })

  it('loadVersion devolve a versão', async () => {
    const gw = createFakeSpecificationGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(loadVersion({ id: VERSION_ID }))
    expect(result.payload).toEqual(version({ id: VERSION_ID }))
    expect(gw.calls.getVersion[0][0]).toBe(VERSION_ID)
  })

  it('rejeita com o erro refinado do gateway', async () => {
    const { store } = await setup(
      createFakeSpecificationGateway({ getVersion: failResult('not_found') }),
    )
    const result = await store.dispatch(loadVersion({ id: VERSION_ID }))
    expect(result.payload).toEqual({ kind: 'not_found' })
    expect(result.meta).toMatchObject({ discarded: false })
  })
})

describe('escritas', () => {
  it('createVersion envia a chave e o pedido uma vez', async () => {
    const gw = createFakeSpecificationGateway()
    const { store } = await setup(gw)
    const request = { sourceVersionId: null, notes: 'Obs' }
    const result = await store.dispatch(
      createVersion({ variantId: VARIANT_ID, idempotencyKey: 'k1', request }),
    )
    expect(createVersion.fulfilled.match(result)).toBe(true)
    expect(gw.calls.createVersion).toEqual([[VARIANT_ID, 'k1', request]])
  })

  it('replaceSpecificationContent envia o conteúdo inteiro uma vez', async () => {
    const gw = createFakeSpecificationGateway()
    const { store } = await setup(gw)
    const result = await store.dispatch(
      replaceSpecificationContent({ id: VERSION_ID, request: content }),
    )
    expect(replaceSpecificationContent.fulfilled.match(result)).toBe(true)
    expect(gw.calls.replaceContent).toEqual([[VERSION_ID, content]])
  })

  it('deleteDraft, approveVersion (com o revision) e obsoleteVersion', async () => {
    const gw = createFakeSpecificationGateway()
    const { store } = await setup(gw)
    expect(deleteDraft.fulfilled.match(await store.dispatch(deleteDraft({ id: VERSION_ID })))).toBe(
      true,
    )
    const approved = await store.dispatch(approveVersion({ id: VERSION_ID, revision: 4 }))
    expect(approved.payload).toMatchObject({ status: 'approved' })
    const obsolete = await store.dispatch(obsoleteVersion({ id: VERSION_ID }))
    expect(obsolete.payload).toMatchObject({ status: 'obsolete' })
    expect(gw.calls.deleteDraft).toEqual([[VERSION_ID]])
    expect(gw.calls.approve).toEqual([[VERSION_ID, 4]])
    expect(gw.calls.obsolete).toEqual([[VERSION_ID]])
  })

  it('propaga o código refinado', async () => {
    const { store } = await setup(
      createFakeSpecificationGateway({
        approve: failResult('conflict', 'inactive_reference'),
      }),
    )
    const result = await store.dispatch(approveVersion({ id: VERSION_ID, revision: 1 }))
    expect(result.payload).toEqual({ kind: 'conflict', reason: 'inactive_reference' })
  })

  it.each([
    [
      'createVersion',
      'createVersion',
      (s: Store) =>
        s.dispatch(
          createVersion({
            variantId: VARIANT_ID,
            idempotencyKey: 'k',
            request: { sourceVersionId: null, notes: null },
          }),
        ),
    ],
    [
      'replaceContent',
      'replaceContent',
      (s: Store) => s.dispatch(replaceSpecificationContent({ id: VERSION_ID, request: content })),
    ],
    ['deleteDraft', 'deleteDraft', (s: Store) => s.dispatch(deleteDraft({ id: VERSION_ID }))],
    [
      'approve',
      'approve',
      (s: Store) => s.dispatch(approveVersion({ id: VERSION_ID, revision: 1 })),
    ],
    ['obsolete', 'obsolete', (s: Store) => s.dispatch(obsoleteVersion({ id: VERSION_ID }))],
  ] as const)('%s não repete depois de falha de rede', async (_name, method, run) => {
    const gw = createFakeSpecificationGateway({ [method]: failResult('network') })
    const { store } = await setup(gw)
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'network' })
    expect(gw.calls[method]).toHaveLength(1)
  })

  it('issueVersionIdempotencyKey usa o gerador injetado', async () => {
    const { store } = await setupEngineeringStore({ newIdempotencyKey: () => 'chave-fixa' })
    expect(store.dispatch(issueVersionIdempotencyKey())).toBe('chave-fixa')
  })
})

type Store = Awaited<ReturnType<typeof setup>>['store']
type Run = (store: Store) => Promise<{ type: string; payload?: unknown; meta: unknown }>

const request = { sourceVersionId: null, notes: null }
const RUNS: Record<string, [string, Run]> = {
  loadVersionPage: [
    'listVersions',
    (s) => s.dispatch(loadVersionPage({ variantId: VARIANT_ID, page: 1 })),
  ],
  loadCurrentVersion: [
    'getCurrent',
    (s) => s.dispatch(loadCurrentVersion({ variantId: VARIANT_ID })),
  ],
  loadVersion: ['getVersion', (s) => s.dispatch(loadVersion({ id: VERSION_ID }))],
  createVersion: [
    'createVersion',
    (s) => s.dispatch(createVersion({ variantId: VARIANT_ID, idempotencyKey: 'k', request })),
  ],
  replaceSpecificationContent: [
    'replaceContent',
    (s) => s.dispatch(replaceSpecificationContent({ id: VERSION_ID, request: content })),
  ],
  deleteDraft: ['deleteDraft', (s) => s.dispatch(deleteDraft({ id: VERSION_ID }))],
  approveVersion: ['approve', (s) => s.dispatch(approveVersion({ id: VERSION_ID, revision: 1 }))],
  obsoleteVersion: ['obsolete', (s) => s.dispatch(obsoleteVersion({ id: VERSION_ID }))],
}

describe('descarte na troca de loja', () => {
  it.each(Object.keys(RUNS))('%s descarta o resultado', async (name) => {
    const [method, run] = RUNS[name]
    const pending = deferred<Result<unknown>>()
    const gw = createFakeSpecificationGateway()
    gw.respond(method as never, (() => pending.promise) as never)
    const context = await setup(gw)
    context.gateway.respond('getIdentity', ok(twoTenantIdentity('tenant-a')))
    context.gateway.respond('selectTenant', (tenantId) => ok(twoTenantIdentity(tenantId)))
    await context.store.dispatch(handleForbidden())
    const running = run(context.store)
    await context.store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    pending.resolve(okResult(method === 'listVersions' ? [] : undefined) as Result<unknown>)
    expect((await running).meta).toMatchObject({ requestStatus: 'rejected', discarded: true })
  })
})

describe('403', () => {
  it.each(Object.keys(RUNS))('%s recarrega as permissões antes de rejeitar', async (name) => {
    const [method, run] = RUNS[name]
    const gw = createFakeSpecificationGateway({ [method]: failResult('forbidden') })
    const { store, gateway } = await setup(gw)
    const before = gateway.calls.getIdentity.length
    const result = await run(store)
    expect(result.payload).toEqual({ kind: 'forbidden' })
    expect(gateway.calls.getIdentity.length).toBe(before + 1)
  })
})
