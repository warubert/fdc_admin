// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { components, STANDARD, variance } from '../application/testing/actualCostFixtures'
import type { Variance } from '../domain/actualCost'
import type { Loadable } from '../state/loadable'
import { PRODUCT_ID, renderCosting, VARIANT_ID } from './testing/renderCosting'
import { VarianceSection } from './VarianceSection'

afterEach(cleanup)

const REF = { productId: PRODUCT_ID, variantId: VARIANT_ID }
const ready = (value: Variance): Loadable<Variance> => ({ status: 'ready', value })

async function render(
  entry: Loadable<Variance>,
  {
    permissions,
    variantRef = REF,
  }: { permissions?: string[]; variantRef?: typeof REF | null } = {},
) {
  const onRetry = vi.fn()
  const rendered = await renderCosting(
    <VarianceSection entry={entry} variantRef={variantRef} onRetry={onRetry} />,
    { permissions },
  )
  return { ...rendered, onRetry }
}

const cells = (name: RegExp) =>
  within(screen.getByRole('row', { name }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('VarianceSection', () => {
  it('mostra as cinco colunas por componente e no total, com os valores exatos', async () => {
    await render(ready(variance()))
    const table = within(screen.getByRole('table', { name: 'Variação por componente' }))
    expect(table.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Componente',
      'Padrão unitário',
      'Padrão (8 peças)',
      'Real',
      'Variação',
      'Variação %',
    ])
    expect(cells(/Mão de obra/)).toEqual([
      'Mão de obra',
      'R$ 30,000000',
      'R$ 30,000000',
      'R$ 30,000000',
      '−R$ 1,500000',
      '−4,76 %',
    ])
    expect(cells(/Perdas/).slice(4)).toEqual(['R$ 0,000000', 'Sem percentual'])
    expect(cells(/^Total/)).toEqual([
      'Total',
      'R$ 10,000000',
      'R$ 80,000000',
      'R$ 87,087500',
      'R$ 7,087500',
      '8,86 %',
    ])
  })

  it('variação nula é "Indisponível", também no percentual, mesmo com padrão zero', async () => {
    await render(
      ready(
        variance({
          goodQuantity: 0,
          standard: components({ labor: '0.000000' }),
          variance: components({ labor: null }),
          variancePercent: components({ labor: null }),
        }),
      ),
    )
    expect(cells(/Mão de obra/).slice(4)).toEqual(['Indisponível', 'Indisponível'])
  })

  it('mostra o selo, a preparação planejada e o retrabalho', async () => {
    await render(ready(variance({ isProvisional: false, reworkCost: null })))
    expect(screen.getByText('Congelado')).toBeTruthy()
    expect(
      screen.getByText('Preparação planejada: 15 min (informativa, fora do padrão)'),
    ).toBeTruthy()
    expect(screen.getByText('Retrabalho: Indisponível')).toBeTruthy()
    cleanup()
    await render(ready(variance()))
    expect(screen.getByText('Provisório')).toBeTruthy()
    expect(screen.getByText('Retrabalho: R$ 1,250000')).toBeTruthy()
  })

  it('liga ao custo padrão usado com contexto e permissão de custo da variante', async () => {
    await render(ready(variance()))
    expect(screen.getByRole('link', { name: 'Ver custo padrão usado' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/custo/padroes/${STANDARD}`,
    )
  })

  it.each([
    ['sem contexto da variante', { variantRef: null }],
    ['sem catalog.products.read', { permissions: ['costing.read', 'production.read'] }],
  ])('%s: só o texto, sem link', async (_, options) => {
    await render(ready(variance()), options)
    expect(screen.getByText('Custo padrão congelado na liberação')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Ver custo padrão usado' })).toBeNull()
  })

  it('not_started é informativo', async () => {
    await render({ status: 'failed', error: { kind: 'conflict', code: 'not_started' } })
    expect(screen.getByText('Esta ordem ainda não foi iniciada e não tem custo real.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('falha oferece "Tentar de novo"', async () => {
    const { user, onRetry } = await render({ status: 'failed', error: { kind: 'network' } })
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('mostra o carregamento', async () => {
    await render({ status: 'loading' })
    expect(screen.getByText('Carregando variação…')).toBeTruthy()
  })
})
