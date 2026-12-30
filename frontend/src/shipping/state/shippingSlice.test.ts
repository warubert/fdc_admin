import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  connectCarrier,
  disconnectCarrier,
  loadCarrier,
  loadShippingSettings,
  saveShippingSettings,
} from '../application/shippingThunks'
import { carrier, settings } from '../application/testing/fakeShippingGateway'
import { initialShippingState, shippingSlice } from './shippingSlice'

const reducer = shippingSlice.reducer
const INPUT = { preparation_days: 1, regions: [] }
const loading = reducer(initialShippingState, loadShippingSettings.pending('r1'))
const ready = reducer(loading, loadShippingSettings.fulfilled(settings(), 'r1'))

describe('slice shipping', () => {
  it('carrega a configuração', () => {
    expect(loading.settings).toMatchObject({ status: 'loading', requestId: 'r1', data: null })
    expect(ready.settings).toMatchObject({ status: 'ready', data: settings(), error: null })
  })

  it('só o último pedido vale', () => {
    const second = reducer(loading, loadShippingSettings.pending('r2'))
    expect(reducer(second, loadShippingSettings.fulfilled(settings(), 'r1')).settings.data).toBe(
      null,
    )
  })

  it('guarda o erro e ignora o descarte', () => {
    const failed = loadShippingSettings.rejected(
      null,
      'r1',
      undefined,
      { kind: 'unavailable' },
      { discarded: false },
    )
    expect(reducer(loading, failed).settings).toMatchObject({
      status: 'failed',
      error: { kind: 'unavailable' },
    })
    const discarded = loadShippingSettings.rejected(
      null,
      'r1',
      undefined,
      { kind: 'unexpected' },
      { discarded: true },
    )
    expect(reducer(loading, discarded).settings.status).toBe('loading')
  })

  it('salvar substitui o dado e invalida leituras em voo', () => {
    const reading = reducer(ready, loadShippingSettings.pending('r2'))
    const saved = settings({ version: 2 })
    const state = reducer(reading, saveShippingSettings.fulfilled(saved, 'm1', INPUT))
    expect(state.settings).toMatchObject({ status: 'ready', data: saved })
    const late = reducer(state, loadShippingSettings.fulfilled(settings(), 'r2'))
    expect(late.settings.data).toEqual(saved)
  })

  it('SuperFrete: conectar substitui o dado e invalida leituras em voo; desconectar o ajusta', () => {
    const reading = reducer(initialShippingState, loadCarrier.pending('r1'))
    const token = () => 'x'
    const connected = reducer(
      reading,
      connectCarrier.fulfilled(carrier(), 'm1', { token }, undefined as never),
    )
    const late = reducer(
      connected,
      loadCarrier.fulfilled(carrier({ status: 'rejected' }), 'r1', undefined, undefined as never),
    )
    expect(late.carrier.data).toEqual(carrier())
    const gone = disconnectCarrier.fulfilled(undefined, 'm2', undefined, undefined as never)
    expect(reducer(late, gone).carrier.data).toEqual(
      carrier({ status: 'disconnected', connectedAt: null }),
    )
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s zera o slice', (_, action) => {
    expect(reducer(ready, action)).toEqual(initialShippingState)
  })
})
