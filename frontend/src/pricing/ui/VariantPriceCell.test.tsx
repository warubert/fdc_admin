// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { renderWithStore } from '../../test/renderWithStore'
import { loadVariantPrice } from '../application/priceThunks'
import {
  createFakePriceGateway,
  variantPrice,
  type FakePriceGateway,
} from '../application/testing/fakePriceGateway'
import { VariantPriceCell } from './VariantPriceCell'

afterEach(cleanup)

function setup(priceGateway: FakePriceGateway) {
  const rendered = renderWithStore(
    <table>
      <tbody>
        <tr>
          <VariantPriceCell variantId="v1" sku="CAM-AZUL-M" />
        </tr>
      </tbody>
    </table>,
    { deps: { priceGateway } },
  )
  const load = () => act(() => rendered.store.dispatch(loadVariantPrice({ variantId: 'v1' })))
  return { ...rendered, load }
}

describe('VariantPriceCell', () => {
  it('antes da consulta mostra carregando, com a célula ocupada', () => {
    setup(createFakePriceGateway())
    expect(screen.getByRole('cell').textContent).toBe('Carregando preço…')
    expect(screen.getByRole('cell').getAttribute('aria-busy')).toBe('true')
  })

  it('com preço mostra o valor em reais', async () => {
    const { load } = setup(
      createFakePriceGateway({ get: okResult(variantPrice({ amount: '129.90' })) }),
    )
    await load()
    expect(screen.getByRole('cell').textContent).toBe('R$ 129,90')
    expect(screen.getByRole('cell').getAttribute('aria-busy')).toBeNull()
  })

  it('preço zero é exibido como R$ 0,00', async () => {
    const { load } = setup(createFakePriceGateway({ get: okResult(variantPrice({ amount: '0' })) }))
    await load()
    expect(screen.getByRole('cell').textContent).toBe('R$ 0,00')
  })

  it('sem preço mostra "Sem preço"', async () => {
    const { load } = setup(createFakePriceGateway())
    await load()
    expect(screen.getByRole('cell').textContent).toBe('Sem preço')
  })

  it('na falha mostra o aviso e tenta de novo só daquela variante', async () => {
    const priceGateway = createFakePriceGateway({ get: failResult('network') })
    const { load, user } = setup(priceGateway)
    await load()
    expect(screen.getByText('Preço indisponível.')).toBeTruthy()
    priceGateway.respond('get', okResult(variantPrice({ amount: '10.5' })))
    await user.click(screen.getByRole('button', { name: 'Tentar carregar o preço de CAM-AZUL-M' }))
    await waitFor(() => expect(screen.getByRole('cell').textContent).toBe('R$ 10,50'))
    expect(priceGateway.calls.get.map((call) => call.variantId)).toEqual(['v1', 'v1'])
  })
})
