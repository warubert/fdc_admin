// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reportSearch } from '../domain/reportQueryString'
import { useReportPageCorrection, useReportQuery } from './useReportQuery'

const navigation = vi.hoisted(() => ({ params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({ useSearchParams: () => navigation.params }))

afterEach(cleanup)

const V = '11111111-1111-4111-8111-111111111111'
const P = '22222222-2222-4222-8222-222222222222'
const read = (query: string) => {
  navigation.params = new URLSearchParams(query)
  return renderHook(() => useReportQuery(() => '2026-12-23')).result.current
}
const DEFAULT = { from: '2026-11-24', to: '2026-12-23' }

describe('useReportQuery', () => {
  it('sem parâmetros aplica os últimos 30 dias sem corrigir o endereço', () => {
    expect(read('')).toEqual({
      ...DEFAULT,
      variantId: null,
      productId: null,
      page: 1,
      periodError: null,
      normalized: false,
    })
  })

  it('lê período, variante, produto e página', () => {
    expect(read(`de=2026-12-01&ate=2026-12-10&variante=${V}&produto=${P}&pagina=3`)).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-10',
      variantId: V,
      productId: P,
      page: 3,
      normalized: false,
    })
  })

  it.each([
    'de=ontem&ate=2026-12-10',
    'de=2026-12-01',
    'pagina=0',
    'pagina=x',
    'variante=abc',
    `produto=${P}`,
  ])('corrige "%s"', (query) => {
    expect(read(query).normalized).toBe(true)
  })

  it('data inválida volta ao padrão; página acima do limite é cortada', () => {
    expect(read('de=2026-02-30&ate=2026-12-10')).toMatchObject(DEFAULT)
    expect(read('pagina=999')).toMatchObject({ page: 201, normalized: true })
  })

  it('período bem formado mas inválido é mantido com o erro', () => {
    expect(read('de=2026-12-10&ate=2026-12-01')).toMatchObject({
      from: '2026-12-10',
      periodError: 'from_after_to',
      normalized: false,
    })
  })

  it('o endereço omite vazios e a página 1', () => {
    expect(reportSearch({ ...DEFAULT, variantId: null, productId: null, page: 1 })).toBe(
      '?de=2026-11-24&ate=2026-12-23',
    )
    expect(reportSearch({ variantId: V, productId: P, page: 2 })).toBe(
      `?variante=${V}&produto=${P}&pagina=2`,
    )
    expect(reportSearch({})).toBe('')
  })
})

describe('useReportPageCorrection', () => {
  it('corrige de novo se os dados encolherem depois de uma página válida, sem laço', () => {
    const goTo = vi.fn()
    const hook = renderHook(
      ({ total, page }: { total: number | null; page: number }) =>
        useReportPageCorrection(total, page, 'periodo', goTo),
      { initialProps: { total: 10 as number | null, page: 3 } },
    )
    expect(goTo).toHaveBeenCalledTimes(1)
    // A página corrigida também não existe: não há segunda correção.
    hook.rerender({ total: 0, page: 2 })
    expect(goTo).toHaveBeenCalledTimes(1)
    hook.rerender({ total: 200, page: 1 })
    hook.rerender({ total: 200, page: 4 })
    hook.rerender({ total: 60, page: 4 })
    expect(goTo).toHaveBeenCalledTimes(2)
    expect(goTo).toHaveBeenLastCalledWith(2)
  })
})
