// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  collectionSummary,
  createFakeStorefrontGateway,
  publishedProduct,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import { SectionFormDialog, type SectionFormDialogProps } from './SectionFormDialog'
import { renderStorefront } from './testing/renderStorefront'

afterEach(cleanup)

async function show(props: Partial<SectionFormDialogProps> = {}) {
  const storefrontGateway = createFakeStorefrontGateway({
    listPublished: storefrontOk({
      total: 1,
      items: [publishedProduct({ productId: 'a', name: 'Camiseta' })],
    }),
  })
  const onSave = vi.fn().mockResolvedValue(null)
  const rendered = await renderStorefront(
    <SectionFormDialog
      collections={[collectionSummary()]}
      onSave={onSave}
      onClose={() => {}}
      {...props}
    />,
    { storefrontGateway },
  )
  return { ...rendered, onSave }
}

const save = () => screen.getByRole('button', { name: 'Salvar seção' })
const kind = () => screen.getByRole('combobox', { name: 'Tipo' })

describe('SectionFormDialog', () => {
  it('mostra os erros de cada tipo', async () => {
    const { user, onSave } = await show()
    await user.selectOptions(kind(), 'featured_collection')
    await user.click(save())
    expect(screen.getByText('Escolha uma coleção.')).toBeTruthy()
    await user.selectOptions(kind(), 'featured_products')
    await user.click(save())
    expect(screen.getByText('Escolha de 1 a 24 produtos.')).toBeTruthy()
    await user.selectOptions(kind(), 'text')
    await user.click(save())
    expect(screen.getByText('Escreva o texto.')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('oferece só as posições da homepage nos banners', async () => {
    await show()
    const options = within(
      screen.getByRole('combobox', { name: 'Posição dos banners' }),
    ).getAllByRole('option')
    expect(options.map((option) => (option as HTMLOptionElement).value)).toEqual([
      'home_hero',
      'home_secondary',
    ])
  })

  it('escolhe produtos publicados e salva', async () => {
    const { user, onSave } = await show()
    await user.selectOptions(kind(), 'featured_products')
    await user.click(screen.getByRole('button', { name: 'Escolher produtos' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Camiseta' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Camiseta')).toBeTruthy()
    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({
      kind: 'featured_products',
      productIds: ['a'],
      title: null,
    })
  })

  it('editar mantém o tipo e mostra a recusa', async () => {
    const onSave = vi.fn().mockResolvedValue('Recusado.')
    const { user } = await show({
      section: { id: 's', position: 0, kind: 'text', title: null, body: 'antes' },
      onSave,
    })
    expect(screen.queryByRole('combobox', { name: 'Tipo' })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Texto' }), {
      target: { value: 'depois' },
    })
    await user.click(save())
    expect(onSave).toHaveBeenCalledWith({ kind: 'text', title: null, body: 'depois' })
    expect((await screen.findByRole('alert')).textContent).toBe('Recusado.')
  })
})
