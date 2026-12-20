// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  conversion,
  createFakeMaterialGateway,
  material,
  materialDetails,
} from '../../materials/application/testing/fakeMaterialGateway'
import type { Result } from '../application/ports'
import { loadMaterialReferences } from '../application/referenceThunks'
import {
  createFakeSpecificationGateway,
  failResult,
  item,
  MATERIAL_A,
  MATERIAL_B,
  okResult,
  VERSION_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion } from '../domain/specification'
import { ItemDialog } from './ItemDialog'
import { ALL, renderEngineering } from './testing/renderEngineering'

afterEach(cleanup)

const MATERIAL_C = '77777777-0000-4000-8000-000000000003'
const draft = version({
  id: VERSION_ID,
  status: 'draft',
  revision: 3,
  notes: 'Obs',
  items: [item()],
  operations: [],
})

function materialGateway() {
  return createFakeMaterialGateway({
    list: catalogOk([
      material({ id: MATERIAL_A, name: 'Tecido algodão' }),
      material({ id: MATERIAL_B, name: 'Caixa', status: 'inactive' }),
      material({ id: MATERIAL_C, name: 'Linha', baseUnit: 'unit' }),
    ]),
    get: (id) =>
      catalogOk(
        id === MATERIAL_C
          ? materialDetails({ id, baseUnit: 'unit', name: 'Linha' })
          : materialDetails({ id, baseUnit: 'm' }, [
              conversion({ unitCode: 'm', baseUnit: 'm' }),
              conversion({ unitCode: 'cm', baseUnit: 'm', factorToBase: '0.010000' }),
            ]),
      ),
  })
}

async function setup(
  {
    index = null,
    gateway = createFakeSpecificationGateway(),
    value = draft,
  }: {
    index?: number | null
    gateway?: ReturnType<typeof createFakeSpecificationGateway>
    value?: SpecificationVersion
  } = {},
  materials = materialGateway(),
) {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  const onReload = vi.fn()
  const rendered = await renderEngineering(
    <ItemDialog
      version={value}
      index={index}
      onClose={onClose}
      onSaved={onSaved}
      onReload={onReload}
    />,
    {
      permissions: ALL,
      specificationGateway: gateway,
      materialGateway: materials,
      beforeRender: (store) => void store.dispatch(loadMaterialReferences()),
    },
  )
  await waitFor(() =>
    expect(
      screen.getByRole('combobox', { name: 'Material' }).querySelectorAll('option').length,
    ).toBeGreaterThan(1),
  )
  return { ...rendered, gateway, materials, onClose, onSaved, onReload }
}

const material$ = () => screen.getByRole('combobox', { name: 'Material' })
const unit$ = () => screen.getByRole('combobox', { name: 'Unidade' })
const quantity$ = () => screen.getByRole('textbox', { name: 'Quantidade por unidade da variante' })
const loss$ = () => screen.getByRole('textbox', { name: 'Perda planejada (%)' })
const save$ = () => screen.getByRole('button', { name: 'Salvar' })

describe('ItemDialog — campos', () => {
  it('oferece materiais ativos (e o atual, mesmo inativo, na edição) e a perda padrão "0"', async () => {
    const { user } = await setup()
    expect(screen.getByRole('dialog', { name: 'Adicionar item' })).toBeTruthy()
    const names = within(material$())
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(names).toEqual(['Escolha o material', 'Linha', 'Tecido algodão'])
    expect((loss$() as HTMLInputElement).value).toBe('0')
    expect(
      within(screen.getByRole('combobox', { name: 'Tipo' }))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Material direto', 'Embalagem de fabricação'])
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
  })

  it('na edição mostra o material inativo atual com "(inativo)" e os valores formatados', async () => {
    const inactive = version({
      ...draft,
      items: [item({ materialId: MATERIAL_B, quantity: '1.500000', plannedLossPercent: '5.0000' })],
    })
    await setup({ index: 0, value: inactive })
    expect(screen.getByRole('dialog', { name: 'Editar item' })).toBeTruthy()
    expect(within(material$()).getByRole('option', { name: 'Caixa (inativo)' })).toBeTruthy()
    expect((quantity$() as HTMLInputElement).value).toBe('1,5')
    expect((loss$() as HTMLInputElement).value).toBe('5')
  })

  it('carrega as unidades ao escolher o material e limpa a unidade que deixou de valer', async () => {
    const pending = deferred<Result<ReturnType<typeof materialDetails>>>()
    const materials = materialGateway()
    const { user } = await setup({}, materials)
    materials.respond('get', () => pending.promise as never)
    await user.selectOptions(material$(), MATERIAL_A)
    expect(await screen.findByText('Carregando unidades…')).toBeTruthy()
    pending.resolve({
      ok: true,
      value: materialDetails({ id: MATERIAL_A, baseUnit: 'm' }, [
        conversion({ unitCode: 'm' }),
        conversion({ unitCode: 'cm', factorToBase: '0.010000' }),
      ]),
    })
    await waitFor(() => expect(within(unit$()).getAllByRole('option').length).toBe(3))
    await user.selectOptions(unit$(), 'cm')
    materials.respond('get', (id) => catalogOk(materialDetails({ id, baseUnit: 'unit' })))
    await user.selectOptions(material$(), MATERIAL_C)
    await waitFor(() =>
      expect(within(unit$()).queryByRole('option', { name: /Centímetro/ })).toBeNull(),
    )
    expect((unit$() as HTMLSelectElement).value).toBe('')
  })

  it('falha ao carregar as unidades oferece "Tentar de novo"', async () => {
    const materials = materialGateway()
    materials.respond('get', () => ({ ok: false, error: { kind: 'network' } }))
    const { user } = await setup({}, materials)
    await user.selectOptions(material$(), MATERIAL_A)
    const retry = await screen.findByRole('button', { name: 'Tentar de novo: unidades' })
    materials.respond('get', (id) => catalogOk(materialDetails({ id, baseUnit: 'm' })))
    await user.click(retry)
    await waitFor(() => expect(within(unit$()).getAllByRole('option').length).toBeGreaterThan(1))
  })
})

describe('ItemDialog — validação e envio', () => {
  it('mostra erros por campo sem enviar', async () => {
    const { user, gateway } = await setup()
    await user.click(save$())
    expect(screen.getByText('Escolha o material.')).toBeTruthy()
    expect(screen.getByText('Informe o valor.')).toBeTruthy()
    expect(screen.getByText('Escolha a unidade.')).toBeTruthy()
    expect(quantity$().getAttribute('aria-invalid')).toBe('true')
    expect(quantity$().getAttribute('aria-describedby')).toBeTruthy()
    expect(gateway.calls.replaceContent).toHaveLength(0)
  })

  it('recusa quantidade zero, casas demais, ponto ambíguo e perda de 100', async () => {
    const { user } = await setup()
    await user.selectOptions(material$(), MATERIAL_A)
    await waitFor(() => expect(within(unit$()).getAllByRole('option').length).toBeGreaterThan(1))
    await user.selectOptions(unit$(), 'm')
    await user.type(quantity$(), '0')
    await user.clear(loss$())
    await user.type(loss$(), '100')
    await user.click(save$())
    expect(screen.getByText('A quantidade deve ser maior que zero.')).toBeTruthy()
    expect(screen.getByText('A perda deve ser menor que 100.')).toBeTruthy()
    await user.clear(quantity$())
    await user.type(quantity$(), '1.234')
    await user.click(save$())
    expect(screen.getByText('Use vírgula para separar as casas decimais.')).toBeTruthy()
  })

  it('recusa material já presente em outro item', async () => {
    const { user, gateway } = await setup()
    await user.selectOptions(material$(), MATERIAL_A)
    await waitFor(() => expect(within(unit$()).getAllByRole('option').length).toBeGreaterThan(1))
    await user.selectOptions(unit$(), 'm')
    await user.type(quantity$(), '2')
    await user.click(save$())
    expect(screen.getByText('Este material já está na ficha.')).toBeTruthy()
    expect(gateway.calls.replaceContent).toHaveLength(0)
  })

  it('salva o conteúdo inteiro com a revisão lida e fecha', async () => {
    const { user, gateway, onSaved } = await setup()
    await user.selectOptions(material$(), MATERIAL_C)
    await waitFor(() => expect(within(unit$()).getAllByRole('option').length).toBeGreaterThan(1))
    await user.selectOptions(unit$(), 'unit')
    await user.type(quantity$(), '2,5')
    await user.clear(loss$())
    await user.type(loss$(), '1,5')
    await user.click(save$())
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(gateway.calls.replaceContent).toHaveLength(1)
    const [id, request] = gateway.calls.replaceContent[0]
    expect(id).toBe(VERSION_ID)
    expect(request).toEqual({
      revision: 3,
      notes: 'Obs',
      items: [
        {
          materialId: MATERIAL_A,
          kind: 'direct_material',
          quantity: '1.500000',
          unit: 'm',
          plannedLossPercent: '5.0000',
        },
        {
          materialId: MATERIAL_C,
          kind: 'direct_material',
          quantity: '2.5',
          unit: 'unit',
          plannedLossPercent: '1.5',
        },
      ],
      operations: [],
    })
  })

  it('na edição substitui o item na mesma posição', async () => {
    const { user, gateway, onSaved } = await setup({ index: 0 })
    await waitFor(() => expect((unit$() as HTMLSelectElement).value).toBe('m'))
    await user.clear(quantity$())
    await user.type(quantity$(), '3')
    await user.click(save$())
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(gateway.calls.replaceContent[0][1].items).toEqual([
      {
        materialId: MATERIAL_A,
        kind: 'direct_material',
        quantity: '3',
        unit: 'm',
        plannedLossPercent: '5',
      },
    ])
  })

  it('duplo clique envia uma vez só', async () => {
    const pending = deferred<Result<SpecificationVersion>>()
    const gateway = createFakeSpecificationGateway({ replaceContent: () => pending.promise })
    const { user } = await setup({ index: 0, gateway })
    await waitFor(() => expect((unit$() as HTMLSelectElement).value).toBe('m'))
    await user.dblClick(save$())
    expect(gateway.calls.replaceContent).toHaveLength(1)
    expect(screen.getByRole('form', { name: 'Editar item' }).getAttribute('aria-busy')).toBe('true')
    pending.resolve(okResult(draft))
  })
})

describe('ItemDialog — recusas do servidor', () => {
  async function submitWith(failure: Result<never>) {
    const gateway = createFakeSpecificationGateway({ replaceContent: failure })
    const rendered = await setup({ index: 0, gateway })
    await waitFor(() => expect((unit$() as HTMLSelectElement).value).toBe('m'))
    await rendered.user.click(save$())
    await screen.findByRole('alert')
    return { ...rendered, gateway }
  }

  it.each([
    ['duplicate_material', 'Este material já está na ficha.'],
    [
      'quantity_precision',
      'A conversão para a unidade-base passaria de seis casas decimais. Use outra unidade ou ajuste a quantidade.',
    ],
    ['unit_not_allowed', 'Esta unidade não é permitida para o material.'],
    ['too_many_entries', 'A versão pode ter até 200 itens e 100 operações.'],
  ] as const)('%s mantém o diálogo e os dados', async (reason, text) => {
    const { onClose, onSaved } = await submitWith(failResult('conflict', reason))
    expect(screen.getByRole('alert').textContent).toBe(text)
    expect(quantity$()).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('inactive_reference mostra o texto próprio em português', async () => {
    await submitWith(failResult('validation', 'inactive_reference'))
    expect(screen.getByRole('alert').textContent).toBe(
      'A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo.',
    )
  })

  it('stale_revision oferece "Recarregar versão"', async () => {
    const { user, onReload, gateway } = await submitWith(failResult('conflict', 'stale_revision'))
    await user.click(screen.getByRole('button', { name: 'Recarregar versão' }))
    expect(onReload).toHaveBeenCalled()
    expect(gateway.calls.replaceContent).toHaveLength(1)
  })

  it('resultado incerto oferece "Recarregar versão" e não reenvia sozinho', async () => {
    const { gateway } = await submitWith(failResult('network'))
    expect(screen.getByText('Não foi possível confirmar se a alteração foi salva.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Recarregar versão' })).toBeTruthy()
    expect(gateway.calls.replaceContent).toHaveLength(1)
  })
})

describe('ItemDialog — fechar', () => {
  it('com dados digitados pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await user.type(quantity$(), '2')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    const confirm = await screen.findByRole('dialog', { name: 'Descartar alterações?' })
    expect(onClose).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('sem alterações fecha direto', async () => {
    const { user, onClose } = await setup()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalled()
  })
})
