import type { UnknownAction } from '@reduxjs/toolkit'
import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  approveVersion,
  createVersion,
  deleteDraft,
  loadCurrentVersion,
  loadVersion,
  loadVersionPage,
  obsoleteVersion,
  replaceSpecificationContent,
} from '../application/specificationThunks'
import {
  summaries,
  summary,
  VARIANT_ID,
  VERSION_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import {
  initialSpecificationsState,
  specificationNoticeShown,
  specificationsSlice,
  type SpecificationsState,
} from './specificationsSlice'

const reducer = specificationsSlice.reducer
const reduce = (
  actions: UnknownAction[],
  state: SpecificationsState = initialSpecificationsState,
) => actions.reduce(reducer, state)

const pageArg = { variantId: VARIANT_ID, page: 1 }
const openVersion = (value = version()) =>
  reduce([
    loadVersion.pending('r1', { id: value.id }),
    loadVersion.fulfilled(value, 'r1', { id: value.id }),
  ])

describe('estado inicial', () => {
  it('começa vazio e ocioso', () => {
    const state = reducer(undefined, { type: '@@init' })
    expect(state).toEqual(initialSpecificationsState)
    expect(state.list.status).toBe('idle')
    expect(state.current.version).toBeUndefined()
    expect(state.writing).toBe(false)
  })
})

describe('lista de versões', () => {
  it('guarda variante, página e itens; próxima página só com página cheia', () => {
    const full = summaries(25)
    const state = reduce([
      loadVersionPage.pending('p1', { variantId: VARIANT_ID, page: 2 }),
      loadVersionPage.fulfilled(full, 'p1', { variantId: VARIANT_ID, page: 2 }),
    ])
    expect(state.list).toMatchObject({
      variantId: VARIANT_ID,
      page: 2,
      status: 'ready',
      hasNext: true,
    })
    expect(state.list.items).toHaveLength(25)
    const partial = reduce([
      loadVersionPage.pending('p1', pageArg),
      loadVersionPage.fulfilled(summaries(3), 'p1', pageArg),
    ])
    expect(partial.list.hasNext).toBe(false)
  })

  it('carregando: troca de variante limpa os itens; a mesma variante mantém', () => {
    const loaded = reduce([
      loadVersionPage.pending('p1', pageArg),
      loadVersionPage.fulfilled(summaries(2), 'p1', pageArg),
    ])
    const same = reducer(loaded, loadVersionPage.pending('p2', pageArg))
    expect(same.list.status).toBe('loading')
    expect(same.list.items).toHaveLength(2)
    const other = reducer(loaded, loadVersionPage.pending('p2', { variantId: 'outra', page: 1 }))
    expect(other.list.items).toEqual([])
  })

  it('ignora resposta de requestId obsoleto', () => {
    const state = reduce([
      loadVersionPage.pending('p1', pageArg),
      loadVersionPage.pending('p2', pageArg),
      loadVersionPage.fulfilled(summaries(1), 'p1', pageArg),
    ])
    expect(state.list.status).toBe('loading')
    expect(state.list.items).toEqual([])
  })

  it('falha guarda o erro; descartada é ignorada', () => {
    const failed = reduce([
      loadVersionPage.pending('p1', pageArg),
      loadVersionPage.rejected(null, 'p1', pageArg, { kind: 'network' }, { discarded: false }),
    ])
    expect(failed.list).toMatchObject({ status: 'failed', error: { kind: 'network' } })
    const discarded = reduce([
      loadVersionPage.pending('p1', pageArg),
      loadVersionPage.rejected(null, 'p1', pageArg, { kind: 'unexpected' }, { discarded: true }),
    ])
    expect(discarded.list.status).toBe('loading')
  })
})

describe('versão vigente', () => {
  const arg = { variantId: VARIANT_ID }

  it('não carregada é undefined; sem vigente é null; com vigente guarda a versão', () => {
    expect(initialSpecificationsState.current.version).toBeUndefined()
    const none = reduce([
      loadCurrentVersion.pending('c1', arg),
      loadCurrentVersion.fulfilled(null, 'c1', arg),
    ])
    expect(none.current).toMatchObject({ status: 'ready', version: null, variantId: VARIANT_ID })
    const found = reduce([
      loadCurrentVersion.pending('c1', arg),
      loadCurrentVersion.fulfilled(version({ status: 'approved' }), 'c1', arg),
    ])
    expect(found.current.version?.status).toBe('approved')
  })

  it('troca de variante volta a undefined; a mesma variante mantém o valor', () => {
    const loaded = reduce([
      loadCurrentVersion.pending('c1', arg),
      loadCurrentVersion.fulfilled(null, 'c1', arg),
    ])
    expect(reducer(loaded, loadCurrentVersion.pending('c2', arg)).current.version).toBeNull()
    expect(
      reducer(loaded, loadCurrentVersion.pending('c2', { variantId: 'outra' })).current.version,
    ).toBeUndefined()
  })

  it('ignora requestId obsoleto e erro descartado; falha guarda o erro', () => {
    const stale = reduce([
      loadCurrentVersion.pending('c1', arg),
      loadCurrentVersion.pending('c2', arg),
      loadCurrentVersion.fulfilled(null, 'c1', arg),
    ])
    expect(stale.current.status).toBe('loading')
    const failed = reduce([
      loadCurrentVersion.pending('c1', arg),
      loadCurrentVersion.rejected(null, 'c1', arg, { kind: 'forbidden' }, { discarded: false }),
    ])
    expect(failed.current).toMatchObject({ status: 'failed', error: { kind: 'forbidden' } })
    const discarded = reduce([
      loadCurrentVersion.pending('c1', arg),
      loadCurrentVersion.rejected(null, 'c1', arg, { kind: 'unexpected' }, { discarded: true }),
    ])
    expect(discarded.current.status).toBe('loading')
  })
})

describe('versão aberta', () => {
  it('guarda a versão carregada', () => {
    const state = openVersion()
    expect(state.version).toMatchObject({ id: VERSION_ID, status: 'ready', value: version() })
  })

  it('trocar de versão limpa o valor anterior; recarregar a mesma mantém', () => {
    const loaded = openVersion()
    expect(reducer(loaded, loadVersion.pending('r2', { id: VERSION_ID })).version.value).toEqual(
      version(),
    )
    expect(reducer(loaded, loadVersion.pending('r2', { id: 'outra' })).version.value).toBeNull()
  })

  it('ignora requestId obsoleto; falha guarda o erro e not_found limpa a versão', () => {
    const stale = reduce([
      loadVersion.pending('r1', { id: VERSION_ID }),
      loadVersion.pending('r2', { id: VERSION_ID }),
      loadVersion.fulfilled(version(), 'r1', { id: VERSION_ID }),
    ])
    expect(stale.version.status).toBe('loading')
    const afterPending = reduce(
      [
        loadVersion.pending('r3', { id: VERSION_ID }),
        loadVersion.rejected(
          null,
          'r3',
          { id: VERSION_ID },
          { kind: 'not_found' },
          { discarded: false },
        ),
      ],
      openVersion(),
    )
    expect(afterPending.version).toMatchObject({ status: 'failed', value: null })
  })
})

describe('escritas', () => {
  const rev = { id: VERSION_ID, request: { revision: 1, notes: null, items: [], operations: [] } }

  it('marcam writing durante a chamada e liberam ao terminar', () => {
    const pending = reducer(openVersion(), replaceSpecificationContent.pending('w1', rev))
    expect(pending.writing).toBe(true)
    const done = reducer(
      pending,
      replaceSpecificationContent.fulfilled(version({ revision: 2 }), 'w1', rev),
    )
    expect(done.writing).toBe(false)
    const failed = reducer(
      pending,
      replaceSpecificationContent.rejected(
        null,
        'w1',
        rev,
        { kind: 'network' },
        { discarded: false },
      ),
    )
    expect(failed.writing).toBe(false)
  })

  it('replace substitui a versão aberta e marca lista e vigente para recarga', () => {
    const base = reduce(
      [
        loadVersionPage.pending('p1', pageArg),
        loadVersionPage.fulfilled(summaries(2), 'p1', pageArg),
        loadCurrentVersion.pending('c1', { variantId: VARIANT_ID }),
        loadCurrentVersion.fulfilled(null, 'c1', { variantId: VARIANT_ID }),
      ],
      openVersion(),
    )
    const saved = reducer(
      base,
      replaceSpecificationContent.fulfilled(version({ revision: 2 }), 'w1', rev),
    )
    expect(saved.version.value?.revision).toBe(2)
    expect(saved.list.status).toBe('idle')
    expect(saved.current.status).toBe('idle')
    expect(saved.list.items).toHaveLength(2)
  })

  it('rejeição mantém o estado salvo', () => {
    const base = openVersion()
    const failed = reducer(
      base,
      replaceSpecificationContent.rejected(
        null,
        'w1',
        rev,
        { kind: 'conflict', reason: 'stale_revision' },
        { discarded: false },
      ),
    )
    expect(failed.version.value).toEqual(version())
    expect(failed.version.status).toBe('ready')
  })

  it('approve e obsolete substituem a versão', () => {
    const approved = reducer(
      openVersion(),
      approveVersion.fulfilled(version({ status: 'approved' }), 'a1', {
        id: VERSION_ID,
        revision: 1,
      }),
    )
    expect(approved.version.value?.status).toBe('approved')
    const obsolete = reducer(
      approved,
      obsoleteVersion.fulfilled(version({ status: 'obsolete' }), 'o1', { id: VERSION_ID }),
    )
    expect(obsolete.version.value?.status).toBe('obsolete')
    expect(obsolete.list.status).toBe('idle')
  })

  it('create guarda a versão criada como aberta', () => {
    const arg = {
      variantId: VARIANT_ID,
      idempotencyKey: 'k',
      request: { sourceVersionId: null, notes: null },
    }
    const created = reducer(
      initialSpecificationsState,
      createVersion.fulfilled(version({ id: 'nova', versionNumber: 4 }), 'n1', arg),
    )
    expect(created.version).toMatchObject({ id: 'nova', status: 'ready' })
    expect(created.version.value?.versionNumber).toBe(4)
    expect(created.list.status).toBe('idle')
  })

  it('deleteDraft limpa a versão aberta e marca recarga', () => {
    const deleted = reducer(
      openVersion(),
      deleteDraft.fulfilled(undefined, 'd1', { id: VERSION_ID }),
    )
    expect(deleted.version).toEqual(initialSpecificationsState.version)
    expect(deleted.list.status).toBe('idle')
  })

  it('excluir outra versão não mexe na aberta', () => {
    const deleted = reducer(openVersion(), deleteDraft.fulfilled(undefined, 'd1', { id: 'outra' }))
    expect(deleted.version.value).toEqual(version())
  })

  it('escrever em outra versão não substitui a aberta', () => {
    const other = reducer(
      openVersion(),
      approveVersion.fulfilled(version({ id: 'outra', status: 'approved' }), 'a1', {
        id: 'outra',
        revision: 1,
      }),
    )
    expect(other.version.value?.status).toBe('draft')
  })
})

describe('avisos e vigente otimista', () => {
  const arg = {
    variantId: VARIANT_ID,
    idempotencyKey: 'k',
    request: { sourceVersionId: null, notes: null },
  }

  it('criar deixa o aviso "created"; excluir deixa "draft_deleted"; o aviso é limpo uma vez', () => {
    const created = reducer(
      initialSpecificationsState,
      createVersion.fulfilled(version({ id: 'nova' }), 'n1', arg),
    )
    expect(created.notice).toBe('created')
    expect(reducer(created, specificationNoticeShown()).notice).toBeNull()
    const deleted = reducer(
      openVersion(),
      deleteDraft.fulfilled(undefined, 'd1', { id: VERSION_ID }),
    )
    expect(deleted.notice).toBe('draft_deleted')
  })

  it('aprovar torna a versão a vigente da variante sem esperar a recarga', () => {
    const approved = reducer(
      openVersion(),
      approveVersion.fulfilled(version({ status: 'approved' }), 'a1', {
        id: VERSION_ID,
        revision: 1,
      }),
    )
    expect(approved.current).toMatchObject({
      variantId: VARIANT_ID,
      status: 'ready',
      version: { id: VERSION_ID, status: 'approved' },
    })
  })

  it('tornar obsoleta a vigente deixa a variante sem vigente; outra versão não mexe', () => {
    const approved = reducer(
      openVersion(),
      approveVersion.fulfilled(version({ status: 'approved' }), 'a1', {
        id: VERSION_ID,
        revision: 1,
      }),
    )
    const obsolete = reducer(
      approved,
      obsoleteVersion.fulfilled(version({ status: 'obsolete' }), 'o1', { id: VERSION_ID }),
    )
    expect(obsolete.current.version).toBeNull()
    const other = reducer(
      approved,
      obsoleteVersion.fulfilled(version({ id: 'outra', status: 'obsolete' }), 'o1', {
        id: 'outra',
      }),
    )
    expect(other.current.version?.id).toBe(VERSION_ID)
  })
})

describe('reset', () => {
  const loaded = reduce(
    [loadVersionPage.pending('p1', pageArg), loadVersionPage.fulfilled([summary()], 'p1', pageArg)],
    openVersion(),
  )

  it('troca de loja e fim de sessão voltam ao estado inicial', () => {
    expect(reducer(loaded, tenantContextReset({ reason: 'switch' }))).toEqual(
      initialSpecificationsState,
    )
    expect(reducer(loaded, tenantContextReset({ reason: 'lost' }))).toEqual(
      initialSpecificationsState,
    )
    expect(reducer(loaded, sessionEnded({ reason: 'logout' }))).toEqual(initialSpecificationsState)
  })
})
