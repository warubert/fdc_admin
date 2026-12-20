// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  failResult as catalogFail,
  okResult as catalogOk,
} from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  product,
  products,
} from '../../catalog/application/testing/fakeProductGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import {
  createFakeSpecificationGateway,
  failResult,
  NEW_VERSION_ID,
  okResult,
  summary,
  VARIANT_ID,
  version,
} from '../application/testing/fakeSpecificationGateway'
import { CopyVersionDialog } from './CopyVersionDialog'
import { MANAGE, renderEngineering } from './testing/renderEngineering'

afterEach(cleanup)

const OTHER_VARIANT = '77777777-7777-4777-8777-777777777777'
const CURRENT = 'bbbbbbbb-0000-4000-8000-000000000002'
const OBSOLETE = 'bbbbbbbb-0000-4000-8000-000000000001'

const sourceVersions = [
  summary({ id: OBSOLETE, variantId: OTHER_VARIANT, versionNumber: 1, status: 'obsolete' }),
  summary({ id: CURRENT, variantId: OTHER_VARIANT, versionNumber: 2, status: 'approved' }),
  summary({
    id: 'bbbbbbbb-0000-4000-8000-000000000003',
    variantId: OTHER_VARIANT,
    versionNumber: 3,
    status: 'draft',
  }),
]

function gateways() {
  return {
    productGateway: createFakeProductGateway({
      list: catalogOk([
        product({ id: 'p-own', name: 'Camiseta básica' }),
        product({ id: 'p-other', name: 'Calça jeans' }),
        product({ id: 'p-third', name: 'Boné' }),
      ]),
    }),
    variantGateway: createFakeVariantGateway({
      list: catalogOk([
        variant({ id: VARIANT_ID, productId: 'p-own', sku: 'CAM-AZUL-M' }),
        variant({
          id: OTHER_VARIANT,
          productId: 'p-own',
          sku: 'CAM-VERDE-G',
          options: [{ name: 'Cor', value: 'Verde' }],
        }),
      ]),
    }),
    specificationGateway: createFakeSpecificationGateway({
      listVersions: okResult(sourceVersions),
    }),
  }
}

function setup(overrides: Partial<ReturnType<typeof gateways>> = {}) {
  const onClose = vi.fn()
  const onCreated = vi.fn()
  const onRefresh = vi.fn()
  const all = { ...gateways(), ...overrides }
  return renderEngineering(
    <CopyVersionDialog
      variantId={VARIANT_ID}
      onClose={onClose}
      onCreated={onCreated}
      onRefresh={onRefresh}
    />,
    { ...all, permissions: MANAGE },
  ).then((rendered) => ({ ...rendered, ...all, onClose, onCreated, onRefresh }))
}

async function reachVersions(user: Awaited<ReturnType<typeof setup>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Camiseta básica' }))
  await user.click(await screen.findByRole('button', { name: /CAM-VERDE-G/ }))
  await screen.findByRole('radio', { name: /Versão 2/ })
}

describe('CopyVersionDialog — passo 1: produto', () => {
  it('carrega os produtos e filtra por nome', async () => {
    const { user, productGateway } = await setup()
    expect(screen.getByRole('dialog', { name: 'Copiar de outra variante' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Produto' })).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Calça jeans' })).toBeTruthy()
    expect(productGateway.calls.list[0]).toMatchObject({ limit: 100, offset: 0, status: null })
    await user.type(screen.getByRole('textbox', { name: 'Filtrar produtos por nome' }), 'CALÇA')
    expect(screen.getByRole('button', { name: 'Calça jeans' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Boné' })).toBeNull()
    await user.clear(screen.getByRole('textbox', { name: 'Filtrar produtos por nome' }))
    await user.type(screen.getByRole('textbox', { name: 'Filtrar produtos por nome' }), 'zzz')
    expect(screen.getByText('Nenhum produto encontrado.')).toBeTruthy()
  })

  it('aviso quando o teto de 1.000 produtos foi atingido', async () => {
    const productGateway = createFakeProductGateway({
      list: ({ limit, offset }) => catalogOk(products(1_100).slice(offset, offset + limit)),
    })
    await setup({ productGateway })
    expect(
      await screen.findByText('Nem todos os produtos foram carregados. Use o filtro.'),
    ).toBeTruthy()
  })

  it('falha com "Tentar de novo"', async () => {
    const productGateway = createFakeProductGateway({ list: catalogFail('network') })
    const { user } = await setup({ productGateway })
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível carregar. Tente novamente.',
    )
    productGateway.respond('list', catalogOk([product({ id: 'p-own', name: 'Camiseta básica' })]))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Camiseta básica' })).toBeTruthy()
  })
})

describe('CopyVersionDialog — passo 2: variante', () => {
  it('lista as variantes do produto sem a própria variante', async () => {
    const { user, variantGateway } = await setup()
    await user.click(await screen.findByRole('button', { name: 'Camiseta básica' }))
    expect(await screen.findByRole('heading', { name: 'Variante' })).toBeTruthy()
    expect(await screen.findByRole('button', { name: /CAM-VERDE-G/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /CAM-AZUL-M/ })).toBeNull()
    expect(variantGateway.calls.list[0]).toMatchObject({
      productId: 'p-own',
      limit: 100,
      offset: 0,
    })
    expect(screen.getByText('Cor: Verde')).toBeTruthy()
  })

  it('produto sem outras variantes mostra mensagem; "Voltar" volta ao passo anterior', async () => {
    const variantGateway = createFakeVariantGateway({
      list: catalogOk([variant({ id: VARIANT_ID, productId: 'p-own' })]),
    })
    const { user } = await setup({ variantGateway })
    await user.click(await screen.findByRole('button', { name: 'Camiseta básica' }))
    expect(await screen.findByText('Este produto não tem outra variante.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('heading', { name: 'Produto' })).toBeTruthy()
  })
})

describe('CopyVersionDialog — passo 3: versão', () => {
  it('lista qualquer versão, com a vigente no topo e o estado de cada uma', async () => {
    const { user, specificationGateway } = await setup()
    await reachVersions(user)
    expect(screen.getByRole('heading', { name: 'Versão' })).toBeTruthy()
    expect(specificationGateway.calls.listVersions[0][0]).toBe(OTHER_VARIANT)
    expect(specificationGateway.calls.listVersions[0][1]).toMatchObject({ limit: 100, offset: 0 })
    const radios = screen.getAllByRole('radio')
    expect(
      radios.map(
        (radio) => radio.getAttribute('aria-label') ?? radio.closest('label')?.textContent,
      ),
    ).toEqual(['Versão 2 — Aprovada · Vigente', 'Versão 1 — Obsoleta', 'Versão 3 — Rascunho'])
  })

  it('copiar envia a origem escolhida, a observação e uma chave por intenção', async () => {
    const { user, specificationGateway, onCreated } = await setup()
    await reachVersions(user)
    expect(
      screen.getByRole('button', { name: 'Copiar para esta variante' }).hasAttribute('disabled'),
    ).toBe(true)
    await user.click(screen.getByRole('radio', { name: /Versão 1/ }))
    await user.type(screen.getByRole('textbox', { name: /Observação/ }), 'Copiada')
    await user.click(screen.getByRole('button', { name: 'Copiar para esta variante' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(NEW_VERSION_ID))
    expect(specificationGateway.calls.createVersion).toEqual([
      [VARIANT_ID, 'chave-1', { sourceVersionId: OBSOLETE, notes: 'Copiada' }],
    ])
  })

  it('resultado incerto: "Tentar de novo" reutiliza a mesma chave e o mesmo corpo', async () => {
    const gateway = createFakeSpecificationGateway({
      listVersions: okResult(sourceVersions),
      createVersion: failResult('network'),
    })
    const { user, onCreated } = await setup({ specificationGateway: gateway })
    await reachVersions(user)
    await user.click(screen.getByRole('radio', { name: /Versão 2/ }))
    await user.click(screen.getByRole('button', { name: 'Copiar para esta variante' }))
    await screen.findByRole('alert')
    gateway.respond('createVersion', okResult(version({ id: NEW_VERSION_ID })))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalled())
    const [first, second] = gateway.calls.createVersion
    expect(second[1]).toBe(first[1])
    expect(second[2]).toEqual(first[2])
  })

  it('escolher outra versão depois de uma falha gera chave nova', async () => {
    const gateway = createFakeSpecificationGateway({
      listVersions: okResult(sourceVersions),
      createVersion: failResult('unexpected'),
    })
    const { user } = await setup({ specificationGateway: gateway })
    await reachVersions(user)
    await user.click(screen.getByRole('radio', { name: /Versão 2/ }))
    await user.click(screen.getByRole('button', { name: 'Copiar para esta variante' }))
    await screen.findByRole('alert')
    await user.click(screen.getByRole('radio', { name: /Versão 1/ }))
    await user.click(screen.getByRole('button', { name: 'Copiar para esta variante' }))
    await waitFor(() => expect(gateway.calls.createVersion).toHaveLength(2))
    expect(gateway.calls.createVersion[1][1]).not.toBe(gateway.calls.createVersion[0][1])
  })

  it('falha ao carregar as versões: "Tentar de novo"', async () => {
    const gateway = createFakeSpecificationGateway({ listVersions: failResult('network') })
    const { user } = await setup({ specificationGateway: gateway })
    await user.click(await screen.findByRole('button', { name: 'Camiseta básica' }))
    await user.click(await screen.findByRole('button', { name: /CAM-VERDE-G/ }))
    await screen.findByRole('alert')
    gateway.respond('listVersions', okResult(sourceVersions))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('radio', { name: /Versão 2/ })).toBeTruthy()
  })

  it('variante sem versão mostra mensagem', async () => {
    const gateway = createFakeSpecificationGateway({ listVersions: okResult([]) })
    const { user } = await setup({ specificationGateway: gateway })
    await user.click(await screen.findByRole('button', { name: 'Camiseta básica' }))
    await user.click(await screen.findByRole('button', { name: /CAM-VERDE-G/ }))
    expect(await screen.findByText('Esta variante não tem versão para copiar.')).toBeTruthy()
  })

  it('aviso de teto de versões', async () => {
    const all = Array.from({ length: 1_100 }, (_, index) =>
      summary({
        id: `cccccccc-0000-4000-8000-${String(index).padStart(12, '0')}`,
        variantId: OTHER_VARIANT,
        versionNumber: 1_100 - index,
        status: 'obsolete',
      }),
    )
    const gateway = createFakeSpecificationGateway({
      listVersions: (_variantId, { limit, offset }) => okResult(all.slice(offset, offset + limit)),
    })
    const { user } = await setup({ specificationGateway: gateway })
    await user.click(await screen.findByRole('button', { name: 'Camiseta básica' }))
    await user.click(await screen.findByRole('button', { name: /CAM-VERDE-G/ }))
    expect(await screen.findByText('Nem todas as versões foram carregadas.')).toBeTruthy()
  })
})

describe('CopyVersionDialog — fechar', () => {
  it('sem escolhas fecha direto', async () => {
    const { user, onClose } = await setup()
    await screen.findByRole('button', { name: 'Calça jeans' })
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('com produto escolhido pede confirmação de descarte', async () => {
    const { user, onClose } = await setup()
    await user.click(await screen.findByRole('button', { name: 'Calça jeans' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    const confirm = await screen.findByRole('dialog', { name: 'Descartar alterações?' })
    expect(onClose).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})
