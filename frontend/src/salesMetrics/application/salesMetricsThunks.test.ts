// @vitest-environment jsdom
import { createElement, Fragment } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { tenantContextReset } from '../../identity/state/events'
import { renderSalesMetrics, READ, NOW } from '../ui/testing/renderSalesMetrics'
import {
  createFakeSalesMetricsGateway,
  metricsFail,
  metricsOk,
} from './testing/fakeSalesMetricsGateway'
import { loadSalesMetrics } from './salesMetricsThunks'

const QUERY = { from: '2026-12-01', to: '2026-12-29', top: 10 }

async function setup(getSalesMetrics: unknown = metricsOk()) {
  const salesMetricsGateway = createFakeSalesMetricsGateway({ getSalesMetrics })
  const rendered = await renderSalesMetrics(createElement(Fragment), {
    salesMetricsGateway,
    permissions: READ,
  })
  return { ...rendered, salesMetricsGateway }
}

describe('loadSalesMetrics', () => {
  it('chama o gateway com a consulta e o sinal do escopo, e grava', async () => {
    const { store, salesMetricsGateway } = await setup()
    await store.dispatch(loadSalesMetrics(QUERY))
    const [query, signal] = salesMetricsGateway.calls.getSalesMetrics[0]
    expect(query).toEqual(QUERY)
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(store.getState().salesMetrics.key).toBe('2026-12-01|2026-12-29|10')
  })

  it('resposta de outra versão de contexto é descartada', async () => {
    const pending = deferred<unknown>()
    const { store } = await setup(() => pending.promise)
    const running = store.dispatch(loadSalesMetrics(QUERY))
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    pending.resolve(metricsOk())
    const outcome = await running
    expect((outcome.meta as { discarded?: boolean }).discarded).toBe(true)
    expect(store.getState().salesMetrics.data).toBeNull()
  })

  it('403 relê as permissões', async () => {
    const { store, gateway } = await setup(metricsFail('forbidden'))
    const before = gateway.calls.getIdentity.length
    await store.dispatch(loadSalesMetrics(QUERY))
    await vi.waitFor(() => expect(gateway.calls.getIdentity.length).toBeGreaterThan(before))
  })

  it('429 marca até quando esperar, sem repetir a chamada', async () => {
    const { store, salesMetricsGateway } = await setup(
      metricsFail('unavailable', { retryAfterSeconds: 30 }),
    )
    const outcome = await store.dispatch(loadSalesMetrics(QUERY))
    expect(outcome.payload).toEqual({
      kind: 'unavailable',
      retryAfterSeconds: 30,
      retryUntil: NOW + 30_000,
    })
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(1)
  })
})
