import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { STORE_TIME_ZONE } from '../../shared/domain/storeTime'
import { loadStorefrontSettings } from '../application/settingsThunks'
import { settings } from '../application/testing/fakeStorefrontGateway'
import { initialStorefrontState, storefrontSlice } from './storefrontSlice'
import { selectStoreTimeZone, type StorefrontRootState } from './storefrontSelectors'

const reduce = storefrontSlice.reducer
const root = (storefront = initialStorefrontState) => ({ storefront }) as StorefrontRootState
const pending = reduce(initialStorefrontState, loadStorefrontSettings.pending('r1', undefined))

describe('slice storefront: acréscimos', () => {
  it('começa vazio', () => {
    expect(initialStorefrontState.settings).toEqual({
      status: 'idle',
      data: null,
      error: null,
      requestId: null,
    })
    expect(initialStorefrontState.domains.items).toEqual([])
    expect(initialStorefrontState.collections.items).toEqual([])
    expect(initialStorefrontState.collection.data).toBeNull()
    expect(initialStorefrontState.homepage.data).toBeNull()
    expect(initialStorefrontState.collectionOptions.items).toEqual([])
    expect(initialStorefrontState.productNames.entries).toEqual({})
  })

  it('carrega as configurações e ignora pedido antigo ou descartado', () => {
    const ready = reduce(pending, loadStorefrontSettings.fulfilled(settings(), 'r1', undefined))
    expect(ready.settings.status).toBe('ready')
    expect(ready.settings.data).toEqual(settings())
    expect(reduce(pending, loadStorefrontSettings.fulfilled(settings(), 'r0', undefined))).toEqual(
      pending,
    )
    const discarded = loadStorefrontSettings.rejected(
      null,
      'r1',
      undefined,
      { kind: 'unexpected' },
      { discarded: true },
    )
    expect(reduce(pending, discarded)).toEqual(pending)
    const failed = loadStorefrontSettings.rejected(
      null,
      'r1',
      undefined,
      { kind: 'network' },
      { discarded: false },
    )
    expect(reduce(pending, failed).settings).toMatchObject({
      status: 'failed',
      error: { kind: 'network' },
    })
  })

  it.each([tenantContextReset({ reason: 'switch' }), sessionEnded({ reason: 'logout' as never })])(
    'zera os acréscimos em $type',
    (action) => {
      const ready = reduce(pending, loadStorefrontSettings.fulfilled(settings(), 'r1', undefined))
      const reset = reduce(ready, action)
      expect(reset.settings).toEqual(initialStorefrontState.settings)
      expect(reset.productNames).toEqual(initialStorefrontState.productNames)
    },
  )

  it('selectStoreTimeZone usa o fuso carregado ou o padrão', () => {
    expect(selectStoreTimeZone(root())).toBe(STORE_TIME_ZONE)
    const ready = reduce(
      pending,
      loadStorefrontSettings.fulfilled(settings({ timezone: 'America/Manaus' }), 'r1', undefined),
    )
    expect(selectStoreTimeZone(root(ready))).toBe('America/Manaus')
  })
})
