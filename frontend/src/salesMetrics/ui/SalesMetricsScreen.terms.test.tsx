// @vitest-environment jsdom
// Nenhum texto sugere dinheiro recebido (ADR-035; FR-009, SC-002; research R8).
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeSalesMetricsGateway,
  emptySalesMetrics,
  metricsOk,
  salesMetrics,
} from '../application/testing/fakeSalesMetricsGateway'
import { SalesMetricsScreen } from './SalesMetricsScreen'
import { renderSalesMetrics } from './testing/renderSalesMetrics'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/indicadores',
}))

afterEach(cleanup)

const FORBIDDEN =
  /\b(recebid[oa]s?|pag[oa]s?|faturad[oa]s?|faturamento|receitas?|arrecadad[oa]s?|arrecadação|lucros?)\b/i
const NOTICE =
  'Venda é pedido confirmado, expedido ou não. O dia do pedido é o da criação. O pagamento é feito fora da plataforma: estes números não indicam dinheiro recebido.'

/** Texto de cada nó separado por espaço, para que palavras vizinhas não se colem. */
function pageText(): string {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const texts: string[] = []
  while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? '')
  for (const element of document.body.querySelectorAll('[aria-label]')) {
    texts.push(element.getAttribute('aria-label') ?? '')
  }
  return texts.join(' ')
}

describe('termos proibidos', () => {
  it.each([
    ['com vendas', salesMetrics()],
    ['período vazio', emptySalesMetrics()],
  ])('%s', async (_, metrics) => {
    await renderSalesMetrics(<SalesMetricsScreen />, {
      salesMetricsGateway: createFakeSalesMetricsGateway({ getSalesMetrics: metricsOk(metrics) }),
    })
    await screen.findByRole('table', { name: 'Pedidos por estado' })
    const text = pageText()
    expect(text).toContain(NOTICE)
    expect(text.replaceAll(NOTICE, '')).not.toMatch(FORBIDDEN)
    expect(text).toContain('Aguardando pagamento')
  })
})
