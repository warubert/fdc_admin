// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeSalesMetricsGateway,
  metricsFail,
  metricsOk,
} from '../application/testing/fakeSalesMetricsGateway'
import { SalesMetricsScreen } from './SalesMetricsScreen'
import { renderSalesMetrics } from './testing/renderSalesMetrics'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/indicadores',
}))

afterEach(cleanup)

const DENIED = 'Você não tem permissão para acessar esta área.'
const gatewayWith = (response: unknown) =>
  createFakeSalesMetricsGateway({ getSalesMetrics: response })

describe('acesso e erros', () => {
  it('sem sales.orders.read: acesso negado, sem consulta', async () => {
    const { salesMetricsGateway } = await renderSalesMetrics(<SalesMetricsScreen />, {
      permissions: [],
    })
    expect(screen.getByRole('heading', { name: DENIED })).toBeTruthy()
    expect(salesMetricsGateway.calls.getSalesMetrics).toEqual([])
  })

  it('403: acesso negado', async () => {
    await renderSalesMetrics(<SalesMetricsScreen />, {
      salesMetricsGateway: gatewayWith(metricsFail('forbidden')),
    })
    expect(await screen.findByRole('heading', { name: DENIED })).toBeTruthy()
  })

  it('429: informa a espera e bloqueia "Tentar de novo"', async () => {
    const salesMetricsGateway = gatewayWith(metricsFail('unavailable', { retryAfterSeconds: 30 }))
    await renderSalesMetrics(<SalesMetricsScreen />, {
      salesMetricsGateway,
      clock: { now: Date.now },
    })
    const alert = await screen.findByRole('alert')
    // O contador assenta no primeiro tique; o primeiro desenho pode arredondar um segundo a mais.
    await vi.waitFor(() =>
      expect(alert.textContent).toMatch(/^Muitas requisições\. Tente de novo em (30|29) s\.$/),
    )
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tentar de novo' })).toHaveProperty(
        'disabled',
        true,
      ),
    )
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(1)
  })

  it.each([
    ['unavailable', 'Serviço indisponível. Tente de novo.'],
    ['network', 'Não foi possível conectar ao servidor. Tente de novo.'],
    // É o que o gateway devolve para uma resposta fora do contrato.
    ['unexpected', 'Ocorreu um erro inesperado.'],
  ] as const)('%s: mensagem, e só o clique consulta de novo', async (kind, message) => {
    const salesMetricsGateway = gatewayWith(metricsFail(kind))
    const { user } = await renderSalesMetrics(<SalesMetricsScreen />, { salesMetricsGateway })
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(screen.queryByRole('region', { name: 'Resumo' })).toBeNull()
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(1)

    salesMetricsGateway.respond('getSalesMetrics', metricsOk())
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('region', { name: 'Resumo' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(2)
  })
})
