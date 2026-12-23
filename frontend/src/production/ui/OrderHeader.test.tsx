// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { order, ORDER_ID } from '../application/testing/productionFixtures'
import { OrderHeader } from './OrderHeader'
import { renderProduction } from './testing/renderProduction'

afterEach(cleanup)

const header = <OrderHeader order={order()} section="custo" variant={null} sku={null} />

describe('OrderHeader — aba Custo', () => {
  it('aparece depois de "Entregas", marcada na seção, com custo e produção', async () => {
    await renderProduction(header, { permissions: ['production.read', 'costing.read'] })
    const links = within(screen.getByRole('navigation', { name: 'Páginas da ordem' })).getAllByRole(
      'link',
    )
    expect(links.map((link) => link.textContent)).toEqual([
      'Resumo',
      'Apontamentos',
      'Materiais',
      'Entregas',
      'Custo',
    ])
    expect(links[4].getAttribute('href')).toBe(`/producao/${ORDER_ID}/custo`)
    expect(links[4].getAttribute('aria-current')).toBe('page')
  })

  it('não aparece sem costing.read', async () => {
    await renderProduction(header, { permissions: ['production.read'] })
    expect(screen.getByRole('link', { name: 'Entregas' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Custo' })).toBeNull()
  })
})
