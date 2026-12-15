// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { loadCategoryIndex } from '../application/categoryThunks'
import type { Result } from '../application/ports'
import {
  categories,
  category,
  createFakeCategoryGateway,
  failResult,
  okResult,
  paginate,
} from '../application/testing/fakeCategoryGateway'
import type { Category } from '../domain/category'
import { ParentCategoryField } from './ParentCategoryField'
import { renderCategories } from './testing/renderCategories'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/categorias',
}))

afterEach(cleanup)

const index = [
  category('roupas', 'Roupas'),
  category('oculos', 'Óculos'),
  category('solares', 'Solares', 'oculos'),
]

function Harness({ initial = null as string | null }) {
  const [value, setValue] = useState<string | null>(initial)
  return (
    <>
      <ParentCategoryField value={value} onChange={setValue} />
      <output data-testid="value">{value ?? 'nenhum'}</output>
    </>
  )
}

async function setup(categoryGateway = createFakeCategoryGateway({ list: okResult(index) })) {
  const rendered = await renderCategories({ categoryGateway, ui: <Harness /> })
  await act(() => rendered.store.dispatch(loadCategoryIndex()))
  return rendered
}

const select = () => screen.getByRole('combobox', { name: 'Categoria pai' }) as HTMLSelectElement
const optionLabels = () => Array.from(select().options).map((option) => option.textContent)

describe('ParentCategoryField', () => {
  it('tem filtro rotulado e seleção com "Sem categoria pai"', async () => {
    await setup()
    expect(screen.getByRole('textbox', { name: 'Filtrar categorias' })).toBeTruthy()
    expect(optionLabels()).toEqual(['Sem categoria pai', 'Óculos', 'Roupas', 'Solares'])
    expect(select().value).toBe('')
  })

  it('seleciona um pai e volta a "Sem categoria pai"', async () => {
    const { user } = await setup()
    await user.selectOptions(select(), 'roupas')
    expect(screen.getByTestId('value').textContent).toBe('roupas')
    await user.selectOptions(select(), '')
    expect(screen.getByTestId('value').textContent).toBe('nenhum')
  })

  it('filtra sem diferenciar maiúsculas e acentos e mantém a selecionada', async () => {
    const { user } = await setup()
    await user.selectOptions(select(), 'roupas')
    await user.type(screen.getByRole('textbox', { name: 'Filtrar categorias' }), 'OCULOS')
    expect(optionLabels()).toEqual(['Sem categoria pai', 'Óculos', 'Roupas'])
  })

  it('avisa quando as opções estão incompletas', async () => {
    const all = categories(1_050)
    await setup(createFakeCategoryGateway({ list: paginate(all) }))
    expect(
      screen.getByText('A loja tem mais de 1.000 categorias; nem todas aparecem nesta lista.'),
    ).toBeTruthy()
  })

  it('falha do índice avisa, permite tentar de novo e não impede "Sem categoria pai"', async () => {
    const categoryGateway = createFakeCategoryGateway({ list: failResult('network') })
    const { user } = await setup(categoryGateway)
    expect(
      screen.getByText('Não foi possível carregar as categorias para escolher o pai.'),
    ).toBeTruthy()
    expect(optionLabels()).toEqual(['Sem categoria pai'])
    categoryGateway.respond('list', okResult(index))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('option', { name: 'Roupas' })).toBeTruthy()
  })

  it('indica o carregamento do índice', async () => {
    const pending = deferred<Result<Category[]>>()
    const rendered = await renderCategories({
      categoryGateway: createFakeCategoryGateway({ list: () => pending.promise }),
      ui: <Harness />,
    })
    void rendered.store.dispatch(loadCategoryIndex())
    expect(await screen.findByText('Carregando categorias…')).toBeTruthy()
    await act(async () => pending.resolve(okResult(index)))
  })
})
