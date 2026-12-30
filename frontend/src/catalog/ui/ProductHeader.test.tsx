// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { product } from '../application/testing/fakeProductGateway'
import { ProductHeader } from './ProductHeader'

afterEach(cleanup)

describe('ProductHeader', () => {
  it('mostra nome como título, slug, estado, variantes ativas e o link de volta', () => {
    render(
      <ProductHeader
        product={product({ status: 'active', activeVariantCount: 2 })}
        canWrite={false}
        backHref="/produtos?pagina=2"
        onEdit={() => {}}
        onTransition={() => {}}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Camiseta básica' })).toBeTruthy()
    expect(screen.getByText('camiseta-basica')).toBeTruthy()
    expect(screen.getByText('Ativo')).toBeTruthy()
    expect(screen.getByText('Variantes ativas: 2')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos produtos' }).getAttribute('href')).toBe(
      '/produtos?pagina=2',
    )
  })

  it('mostra as medidas do produto embalado', () => {
    const header = (overrides: Parameters<typeof product>[0]) => (
      <ProductHeader
        product={product(overrides)}
        canWrite={false}
        backHref="/produtos"
        onEdit={() => {}}
        onTransition={() => {}}
      />
    )
    const { rerender } = render(header({}))
    expect(screen.getByText('Embalado: sem medidas')).toBeTruthy()
    rerender(header({ package: { weightGrams: 300, heightCm: 4, widthCm: 25, lengthCm: 30 } }))
    expect(screen.getByText('Embalado: 300 g, 4 × 25 × 30 cm')).toBeTruthy()
  })

  it('"Editar produto" só com escrita', async () => {
    const onEdit = vi.fn()
    render(
      <ProductHeader
        product={product()}
        canWrite
        backHref="/produtos"
        onEdit={onEdit}
        onTransition={() => {}}
      />,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Editar produto' }))
    expect(onEdit).toHaveBeenCalledTimes(1)
    cleanup()
    render(
      <ProductHeader
        product={product()}
        canWrite={false}
        backHref="/produtos"
        onEdit={onEdit}
        onTransition={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Editar produto' })).toBeNull()
  })

  it('transição chama onTransition com a escolhida', async () => {
    const onTransition = vi.fn()
    render(
      <ProductHeader
        product={product({ status: 'draft' })}
        canWrite
        backHref="/produtos"
        onEdit={() => {}}
        onTransition={onTransition}
      />,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Arquivar' }))
    expect(onTransition).toHaveBeenCalledWith('archive')
  })
})
