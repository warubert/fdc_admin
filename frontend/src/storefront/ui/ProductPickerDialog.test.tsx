// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeStorefrontGateway,
  publishedProduct,
  storefrontFail,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import { ProductPickerDialog } from './ProductPickerDialog'
import { renderStorefront } from './testing/renderStorefront'

afterEach(cleanup)

const listing = storefrontOk({
  total: 26,
  items: [
    publishedProduct({ productId: 'a', name: 'Camiseta' }),
    publishedProduct({ productId: 'b', name: 'Calça', visible: false }),
    publishedProduct({ productId: 'c', name: 'Meia' }),
  ],
})

const gateway = () => createFakeStorefrontGateway({ listPublished: listing })

describe('ProductPickerDialog', () => {
  it('lista 25 por página, marca ocultos e incluídos, e acrescenta um por vez', async () => {
    const onAdd = vi.fn().mockResolvedValue(null)
    const storefrontGateway = gateway()
    const { user } = await renderStorefront(
      <ProductPickerDialog included={['c']} onAdd={onAdd} onClose={() => {}} />,
      { storefrontGateway },
    )
    expect(await screen.findByText('Camiseta')).toBeTruthy()
    expect(storefrontGateway.calls.listPublished[0]).toMatchObject({ limit: 25, offset: 0 })
    expect(screen.getByText('Não aparece na loja')).toBeTruthy()
    expect(screen.getByText('Já incluído')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Acrescentar Meia' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Acrescentar Camiseta' }))
    expect(onAdd).toHaveBeenCalledWith('a')
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(storefrontGateway.calls.listPublished.at(-1)).toMatchObject({ offset: 25 })
  })

  describe('foco depois de acrescentar (o botão do produto acrescentado some)', () => {
    /** Simula o pai: o produto acrescentado passa a constar como incluído. */
    function Harness({ refuse = false, onClose }: { refuse?: boolean; onClose: () => void }) {
      const [included, setIncluded] = useState<string[]>([])
      return (
        <ProductPickerDialog
          included={included}
          onAdd={async (id) => {
            if (refuse) return 'Este produto já está na coleção.'
            setIncluded((ids) => [...ids, id])
            return null
          }}
          onClose={onClose}
        />
      )
    }

    it('vai para o próximo "Acrescentar" e o Esc continua fechando', async () => {
      const onClose = vi.fn()
      const { user } = await renderStorefront(<Harness onClose={onClose} />, {
        storefrontGateway: gateway(),
      })
      await user.click(await screen.findByRole('button', { name: 'Acrescentar Camiseta' }))
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Acrescentar Calça' }),
        ),
      )
      await user.keyboard('{Escape}')
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('sem outro produto a acrescentar, vai para "Fechar"', async () => {
      const { user } = await renderStorefront(<Harness onClose={() => {}} />, {
        storefrontGateway: gateway(),
      })
      await user.click(await screen.findByRole('button', { name: 'Acrescentar Meia' }))
      await user.click(screen.getByRole('button', { name: 'Acrescentar Camiseta' }))
      await user.click(screen.getByRole('button', { name: 'Acrescentar Calça' }))
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fechar' })),
      )
    })

    it('na recusa, o foco volta ao mesmo botão', async () => {
      const { user } = await renderStorefront(<Harness refuse onClose={() => {}} />, {
        storefrontGateway: gateway(),
      })
      await user.click(await screen.findByRole('button', { name: 'Acrescentar Calça' }))
      expect(await screen.findByRole('alert')).toBeTruthy()
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Acrescentar Calça' }),
        ),
      )
    })
  })

  it('seleção múltipla respeita o máximo e confirma', async () => {
    const onConfirm = vi.fn()
    const { user } = await renderStorefront(
      <ProductPickerDialog included={[]} max={1} onConfirm={onConfirm} onClose={() => {}} />,
      { storefrontGateway: gateway() },
    )
    await user.click(await screen.findByRole('checkbox', { name: 'Camiseta' }))
    expect(screen.getByRole('checkbox', { name: 'Meia' })).toHaveProperty('disabled', true)
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(onConfirm).toHaveBeenCalledWith(['a'])
  })

  it('mostra o vazio', async () => {
    await renderStorefront(<ProductPickerDialog included={[]} onAdd={vi.fn()} onClose={() => {}} />)
    expect(
      await screen.findByText(
        'Nenhum produto publicado. Publique produtos na aba Produtos publicados.',
      ),
    ).toBeTruthy()
  })

  it('erro tem "Tentar de novo"', async () => {
    const storefrontGateway = createFakeStorefrontGateway({
      listPublished: storefrontFail('network'),
    })
    const { user } = await renderStorefront(
      <ProductPickerDialog included={[]} onAdd={vi.fn()} onClose={() => {}} />,
      { storefrontGateway },
    )
    await screen.findByRole('alert')
    storefrontGateway.respond('listPublished', listing)
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Camiseta')).toBeTruthy()
  })
})
