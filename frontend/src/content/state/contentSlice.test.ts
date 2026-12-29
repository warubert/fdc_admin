import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadStoreInformation } from '../application/storeInformationThunks'
import { storeInformationView } from '../application/testing/fakeContentGateway'
import { contentSlice, initialContentState } from './contentSlice'

const empty = { status: 'idle', data: null, error: null, requestId: null }

describe('slice content', () => {
  it('começa vazio', () => {
    expect(initialContentState).toEqual({
      information: empty,
      pages: { status: 'idle', query: { page: 1 }, items: [], error: null, requestId: null },
      page: { id: null, ...empty },
      banners: { status: 'idle', query: { page: 1 }, items: [], error: null, requestId: null },
      banner: { id: null, ...empty },
    })
  })

  it.each([tenantContextReset({ reason: 'switch' }), sessionEnded({ reason: 'logout' as never })])(
    'volta ao inicial em $type',
    (action) => {
      const reduce = contentSlice.reducer
      const loading = reduce(initialContentState, loadStoreInformation.pending('r', undefined))
      const ready = reduce(
        loading,
        loadStoreInformation.fulfilled(storeInformationView(), 'r', undefined),
      )
      expect(ready.information.status).toBe('ready')
      expect(reduce(ready, action)).toEqual(initialContentState)
    },
  )
})
