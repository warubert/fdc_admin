// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import { selectTenant } from '../../identity/application/thunks'
import type { Identity } from '../../identity/domain/types'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import {
  createFakeSalesMetricsGateway,
  metricsOk,
  salesMetrics,
} from '../application/testing/fakeSalesMetricsGateway'
import { SalesMetricsScreen } from './SalesMetricsScreen'
import { renderSalesMetrics, switchStore } from './testing/renderSalesMetrics'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/indicadores',
}))

afterEach(cleanup)

const LOJA_A = metricsOk(salesMetrics({ total: '111.11' }))
const LOJA_B = metricsOk(salesMetrics({ total: '222.22' }))

describe('troca de loja', () => {
  it('descarta os números da loja anterior e consulta a nova', async () => {
    const salesMetricsGateway = createFakeSalesMetricsGateway({ getSalesMetrics: LOJA_A })
    const { store } = await renderSalesMetrics(<SalesMetricsScreen />, { salesMetricsGateway })
    expect(await screen.findByText('R$ 111,11')).toBeTruthy()
    const pending = deferred<unknown>()
    salesMetricsGateway.respond('getSalesMetrics', () => pending.promise)
    await switchStore(store)
    expect(screen.queryByText('R$ 111,11')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('Carregando indicadores…')
    await act(async () => pending.resolve(LOJA_B))
    expect(await screen.findByText('R$ 222,22')).toBeTruthy()
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(2)
  })

  it('a resposta atrasada da loja anterior é descartada', async () => {
    const late = deferred<unknown>()
    const salesMetricsGateway = createFakeSalesMetricsGateway({
      getSalesMetrics: () => late.promise,
    })
    const { store } = await renderSalesMetrics(<SalesMetricsScreen />, { salesMetricsGateway })
    salesMetricsGateway.respond('getSalesMetrics', LOJA_B)
    await switchStore(store)
    expect(await screen.findByText('R$ 222,22')).toBeTruthy()
    await act(async () => late.resolve(LOJA_A))
    expect(screen.queryByText('R$ 111,11')).toBeNull()
    expect(screen.getByText('R$ 222,22')).toBeTruthy()
    expect(store.getState().salesMetrics.data?.total).toBe('222.22')
  })

  it('nada é consultado durante a troca', async () => {
    const salesMetricsGateway = createFakeSalesMetricsGateway({ getSalesMetrics: LOJA_A })
    const { store, gateway } = await renderSalesMetrics(<SalesMetricsScreen />, {
      salesMetricsGateway,
    })
    await screen.findByText('R$ 111,11')
    const switching = deferred<ReturnType<typeof ok<Identity>>>()
    const identity = store.getState().identity.identity!
    gateway.respond('selectTenant', () => switching.promise)
    let running!: Promise<unknown>
    await act(async () => {
      running = store.dispatch(selectTenant({ tenantId: 'tenant-b' }))
    })
    expect(selectIsSwitchingTenant(store.getState())).toBe(true)
    expect(screen.queryByText('R$ 111,11')).toBeNull()
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(1)
    salesMetricsGateway.respond('getSalesMetrics', LOJA_B)
    const next = { ...identity, activeTenantId: 'tenant-b' }
    gateway.respond('getIdentity', ok(next))
    await act(async () => {
      switching.resolve(ok(next))
      await running
    })
    expect(await screen.findByText('R$ 222,22')).toBeTruthy()
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(2)
  })

  // Sem isto, a página do produto aberta pelo link voltaria à lista (PB-001; FR-008).
  it('limpa a marca de troca de loja do catálogo', async () => {
    const { store } = await renderSalesMetrics(<SalesMetricsScreen />)
    await screen.findByRole('region', { name: 'Resumo' })
    await switchStore(store)
    expect(await screen.findByRole('region', { name: 'Resumo' })).toBeTruthy()
    expect(store.getState().products.listRequired).toBe(false)
  })
})
