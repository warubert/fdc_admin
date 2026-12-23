// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import {
  PRODUCT_ID,
  standardCostSummaries,
  standardCostSummary,
  STANDARD_COST_ID,
  VARIANT_ID,
} from '../application/testing/costingFixtures'
import type { Loadable, LoadedPage } from '../state/loadable'
import type { StandardCostSummary } from '../domain/variantCost'
import { CurrentStandardCost } from './CurrentStandardCost'
import { StandardCostHistory } from './StandardCostHistory'

afterEach(cleanup)

describe('CurrentStandardCost', () => {
  it('sem padrão mostra "Sem custo padrão."', () => {
    render(<CurrentStandardCost standard={null} />)
    expect(screen.getByText('Sem custo padrão.')).toBeTruthy()
  })

  it('mostra total, instante, ficha e data das taxas', () => {
    render(<CurrentStandardCost standard={standardCostSummary()} />)
    expect(screen.getByText('Custo padrão: R$ 19,100000')).toBeTruthy()
    expect(screen.getByText(`Fixado em ${formatOccurredAt('2026-12-19T10:00:00Z')}`)).toBeTruthy()
    expect(screen.getByText('Ficha versão 3')).toBeTruthy()
    expect(screen.getByText('Taxas de 19/12/2026')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('avisa quando a ficha usada não é mais a vigente', () => {
    render(
      <CurrentStandardCost
        standard={standardCostSummary({
          specificationVersionIsCurrent: false,
          specificationVersionNumber: 2,
        })}
      />,
    )
    expect(
      screen.getByText(
        'O custo padrão vigente foi calculado com a ficha versão 2, que não é mais a vigente.',
      ),
    ).toBeTruthy()
  })
})

const page = (
  items: StandardCostSummary[],
  pageNumber = 1,
  hasNext = false,
): Loadable<LoadedPage<StandardCostSummary>> => ({
  status: 'ready',
  value: { page: pageNumber, items, hasNext },
})

function renderHistory(
  entry: Loadable<LoadedPage<StandardCostSummary>>,
  props: { page?: number; onNavigate?: (page: number) => void; onRetry?: () => void } = {},
) {
  const onNavigate = props.onNavigate ?? vi.fn()
  const onRetry = props.onRetry ?? vi.fn()
  render(
    <StandardCostHistory
      productId={PRODUCT_ID}
      variantId={VARIANT_ID}
      page={props.page ?? 1}
      entry={entry}
      onNavigate={onNavigate}
      onRetry={onRetry}
    />,
  )
  return { onNavigate, onRetry, user: userEvent.setup() }
}

describe('StandardCostHistory', () => {
  it('mostra a tabela com "Vigente", ficha, data das taxas, total e o link do snapshot', () => {
    const items = standardCostSummaries(2)
    renderHistory(page(items))
    const table = screen.getByRole('table', { name: 'Histórico de custos padrão' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Fixado em', 'Ficha', 'Data das taxas', 'Total', 'Situação', 'Detalhe'])
    const [current, older] = within(table).getAllByRole('row').slice(1)
    const cells = within(current).getAllByRole('cell')
    expect(cells.map((cell) => cell.textContent)).toEqual([
      formatOccurredAt('2026-12-19T10:00:00Z'),
      'Versão 2',
      '19/12/2026',
      'R$ 19,100000',
      'Vigente',
      'Ver custo padrão',
    ])
    for (const cell of within(table).getAllByRole('cell')) {
      expect(cell.getAttribute('data-label')).toBeTruthy()
    }
    expect(within(older).getAllByRole('cell')[4].textContent).toBe('Substituído')
    const link = within(current).getByRole('link', {
      name: `Ver custo padrão de ${formatOccurredAt('2026-12-19T10:00:00Z')}`,
    })
    expect(link.getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/custo/padroes/${items[0].id}`,
    )
  })

  it('vazio: "Nenhum custo padrão fixado."', () => {
    renderHistory(page([]))
    expect(screen.getByText('Nenhum custo padrão fixado.')).toBeTruthy()
  })

  it('carregando: mensagem, sem tabela', () => {
    renderHistory({ status: 'loading' })
    expect(screen.getByText('Carregando histórico…')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('página diferente da pedida ainda mostra "Carregando histórico…"', () => {
    renderHistory({ ...page(standardCostSummaries(2), 1), status: 'loading' }, { page: 2 })
    expect(screen.getByText('Carregando histórico…')).toBeTruthy()
  })

  it('falha: mensagem própria e "Tentar de novo: histórico"', async () => {
    const { user, onRetry } = renderHistory({ status: 'failed', error: { kind: 'unexpected' } })
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível carregar. Tente novamente.',
    )
    await user.click(screen.getByRole('button', { name: 'Tentar de novo: histórico' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('paginação: "Anteriores" avança para os mais antigos e "Mais recentes" volta', async () => {
    const { user, onNavigate } = renderHistory(page(standardCostSummaries(25), 2, true), {
      page: 2,
    })
    await user.click(screen.getByRole('button', { name: 'Anteriores' }))
    expect(onNavigate).toHaveBeenLastCalledWith(3)
    await user.click(screen.getByRole('button', { name: 'Mais recentes' }))
    expect(onNavigate).toHaveBeenLastCalledWith(1)
  })

  it('na primeira página "Mais recentes" está desabilitado e sem próxima "Anteriores" também', () => {
    renderHistory(page([standardCostSummary({ id: STANDARD_COST_ID })]))
    expect(
      (screen.getByRole('button', { name: 'Mais recentes' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect((screen.getByRole('button', { name: 'Anteriores' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })
})
