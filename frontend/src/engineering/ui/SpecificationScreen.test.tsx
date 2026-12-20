// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import type { Result } from '../application/ports'
import {
  createFakeSpecificationGateway,
  failResult,
  item,
  okResult,
  operation,
  paginate,
  summaries,
  summary,
  version,
} from '../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion } from '../domain/specification'
import { SpecificationScreen } from './SpecificationScreen'
import {
  MANAGE,
  PRODUCT_ID,
  READ,
  renderEngineering,
  resetNavigation,
  VARIANT_ID,
  type EngineeringNavigation,
} from './testing/renderEngineering'

const navigation = vi.hoisted((): EngineeringNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const CURRENT_ID = 'aaaaaaaa-0000-4000-8000-000000000002'
const OBSOLETE_ID = 'aaaaaaaa-0000-4000-8000-000000000001'
const DRAFT_ID = 'aaaaaaaa-0000-4000-8000-000000000003'

const currentVersion: SpecificationVersion = version({
  id: CURRENT_ID,
  versionNumber: 2,
  status: 'approved',
  origin: 'revision',
  sourceVersionId: OBSOLETE_ID,
  notes: 'Tecido novo',
  approvedAt: '2026-12-10T15:00:00Z',
  items: [item(), item({ position: 2 })],
  operations: [operation()],
})

const versions = [
  summary({
    id: CURRENT_ID,
    versionNumber: 2,
    status: 'approved',
    origin: 'revision',
    notes: 'Tecido novo',
    approvedAt: '2026-12-10T15:00:00Z',
  }),
  summary({
    id: OBSOLETE_ID,
    versionNumber: 1,
    status: 'obsolete',
    approvedAt: '2026-12-01T12:00:00Z',
    obsoletedAt: '2026-12-10T15:00:00Z',
  }),
]

const render = (options: Parameters<typeof renderEngineering>[1] = {}) =>
  renderEngineering(<SpecificationScreen />, {
    specificationGateway: createFakeSpecificationGateway({
      listVersions: okResult(versions),
      getCurrent: okResult(currentVersion),
    }),
    permissions: READ,
    ...options,
  })

describe('SpecificationScreen — identificação', () => {
  it('mostra o SKU, o produto, as opções e o estado da variante', async () => {
    await render()
    expect(await screen.findByRole('heading', { level: 1, name: 'CAM-AZUL-M' })).toBeTruthy()
    expect(screen.getByText('FICHA TÉCNICA')).toBeTruthy()
    expect(screen.getByText('Camiseta básica')).toBeTruthy()
    expect(screen.getByText('Tamanho: M · Cor: Azul')).toBeTruthy()
    expect(screen.getByText('Ativa')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao produto' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}`,
    )
  })
})

describe('SpecificationScreen — versão vigente', () => {
  it('mostra "Carregando ficha técnica…" enquanto consulta', async () => {
    const pending = deferred<Result<SpecificationVersion | null>>()
    await render({
      specificationGateway: createFakeSpecificationGateway({
        getCurrent: () => pending.promise,
        listVersions: okResult([]),
      }),
    })
    expect(await screen.findByText('Carregando ficha técnica…')).toBeTruthy()
    pending.resolve(okResult(null))
    await waitFor(() => expect(screen.queryByText('Carregando ficha técnica…')).toBeNull())
  })

  it('falha com "Tentar de novo" que refaz só a consulta da vigente', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      getCurrent: failResult('network'),
      listVersions: okResult(versions),
    })
    const { user } = await render({ specificationGateway })
    const retry = await screen.findByRole('button', { name: /Tentar de novo.*vigente/ })
    expect(screen.getByRole('alert').textContent).toBe(
      'Não foi possível carregar. Tente novamente.',
    )
    specificationGateway.respond('getCurrent', okResult(currentVersion))
    const before = specificationGateway.calls.listVersions.length
    await user.click(retry)
    expect(await screen.findByText('Versão 2 — vigente')).toBeTruthy()
    expect(specificationGateway.calls.listVersions).toHaveLength(before)
  })

  it('sem vigente explica que a variante continua vendável', async () => {
    await render({
      specificationGateway: createFakeSpecificationGateway({
        getCurrent: okResult(null),
        listVersions: okResult([]),
      }),
    })
    expect(
      await screen.findByText(
        'Esta variante não tem ficha técnica vigente. Ela continua podendo ser vendida.',
      ),
    ).toBeTruthy()
  })

  it('com vigente: número, aprovação, contagens e link', async () => {
    await render()
    const section = await screen.findByRole('region', { name: 'Versão vigente' })
    expect(within(section).getByText('Versão 2 — vigente')).toBeTruthy()
    expect(
      within(section).getByText(`Aprovada em ${formatOccurredAt('2026-12-10T15:00:00Z')}`),
    ).toBeTruthy()
    expect(within(section).getByText('2 itens e 1 operação')).toBeTruthy()
    expect(within(section).getByRole('link', { name: 'Ver versão 2' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica/${CURRENT_ID}`,
    )
  })
})

describe('SpecificationScreen — lista de versões', () => {
  it('tabela com estado, origem, observação, instantes, selo e link por versão', async () => {
    await render()
    const section = await screen.findByRole('region', { name: 'Versões' })
    const headers = within(section)
      .getAllByRole('columnheader')
      .map((header) => header.textContent)
    expect(headers).toEqual([
      'Versão',
      'Estado',
      'Origem',
      'Observação',
      'Criada em',
      'Aprovada em',
      'Obsoleta em',
    ])
    const [first, second] = within(section).getAllByRole('row').slice(1)
    const cells = (row: HTMLElement) => within(row).getAllByRole('cell')
    expect(cells(first)[0].textContent).toBe('2Vigente')
    expect(cells(first)[1].textContent).toBe('Aprovada')
    expect(cells(first)[2].textContent).toBe('Revisão')
    expect(cells(first)[3].textContent).toBe('Tecido novo')
    expect(cells(first)[4].textContent).toBe(formatOccurredAt('2026-12-19T10:00:00Z'))
    expect(cells(first)[5].textContent).toBe(formatOccurredAt('2026-12-10T15:00:00Z'))
    expect(cells(first)[6].textContent).toBe('—')
    expect(cells(second)[0].textContent).toBe('1')
    expect(cells(second)[1].textContent).toBe('Obsoleta')
    expect(cells(second)[3].textContent).toBe('—')
    expect(cells(second)[6].textContent).toBe(formatOccurredAt('2026-12-10T15:00:00Z'))
    expect(within(first).getByRole('link', { name: '2' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica/${CURRENT_ID}`,
    )
    for (const cell of [...cells(first), ...cells(second)]) {
      expect(cell.getAttribute('data-label')).toBeTruthy()
    }
  })

  it('vazio: "Nenhuma versão cadastrada."', async () => {
    await render({
      specificationGateway: createFakeSpecificationGateway({ listVersions: okResult([]) }),
    })
    expect(await screen.findByText('Nenhuma versão cadastrada.')).toBeTruthy()
  })

  it('falha com "Tentar de novo" que refaz só a lista', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: failResult('network'),
      getCurrent: okResult(null),
    })
    const { user } = await render({ specificationGateway })
    const retry = await screen.findByRole('button', { name: /Tentar de novo.*versões/ })
    specificationGateway.respond('listVersions', okResult(versions))
    const before = specificationGateway.calls.getCurrent.length
    await user.click(retry)
    const section = await screen.findByRole('region', { name: 'Versões' })
    expect(await within(section).findByRole('table')).toBeTruthy()
    expect(specificationGateway.calls.getCurrent).toHaveLength(before)
  })

  it('pagina por ?pagina=N, 25 por página', async () => {
    const all = summaries(40)
    resetNavigation(navigation, { query: 'pagina=2' })
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: paginate(all),
      getCurrent: okResult(null),
    })
    await render({ specificationGateway })
    await screen.findByRole('navigation', { name: 'Paginação das versões' })
    expect(specificationGateway.calls.listVersions[0][1]).toEqual({ limit: 25, offset: 25 })
    expect(screen.getAllByRole('row')).toHaveLength(1 + 15)
    expect(screen.getByText('Página 2')).toBeTruthy()
  })

  it('página cheia oferece a próxima e navega pelo endereço', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: paginate(summaries(60)),
      getCurrent: okResult(null),
    })
    const { user } = await render({ specificationGateway })
    await user.click(await screen.findByRole('button', { name: 'Próxima página' }))
    expect(navigation.router.push).toHaveBeenCalledWith(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica?pagina=2`,
    )
  })

  it('?pagina inválido volta à primeira página', async () => {
    resetNavigation(navigation, { query: 'pagina=abc' })
    await render()
    await screen.findByRole('region', { name: 'Versões' })
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith(
        `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica`,
      ),
    )
  })
})

describe('SpecificationScreen — ações de criação', () => {
  it('sem engineering.manage não há ações', async () => {
    await render({ permissions: READ })
    await screen.findByRole('region', { name: 'Versões' })
    expect(screen.queryByRole('button', { name: 'Novo rascunho vazio' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copiar de outra variante' })).toBeNull()
  })

  it('com engineering.manage e variante ativa sem rascunho, mostra as duas ações sem nota', async () => {
    await render({ permissions: MANAGE })
    expect(await screen.findByRole('button', { name: 'Novo rascunho vazio' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copiar de outra variante' })).toBeTruthy()
    expect(screen.queryByText('Variante arquivada não recebe nova versão.')).toBeNull()
    expect(screen.queryByText('Já existe um rascunho aberto.')).toBeNull()
  })

  it('variante arquivada: ações ausentes e nota', async () => {
    await render({
      permissions: MANAGE,
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: VARIANT_ID, status: 'archived' })]),
      }),
    })
    expect(await screen.findByText('Variante arquivada não recebe nova versão.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo rascunho vazio' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copiar de outra variante' })).toBeNull()
  })

  it('rascunho aberto na página: ações ausentes, nota e link para ele', async () => {
    await render({
      permissions: MANAGE,
      specificationGateway: createFakeSpecificationGateway({
        listVersions: okResult([
          summary({ id: DRAFT_ID, versionNumber: 3, status: 'draft' }),
          ...versions,
        ]),
        getCurrent: okResult(currentVersion),
      }),
    })
    expect(await screen.findByText('Já existe um rascunho aberto.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo rascunho vazio' })).toBeNull()
    expect(
      screen.getByRole('link', { name: 'Abrir o rascunho (versão 3)' }).getAttribute('href'),
    ).toBe(`/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/ficha-tecnica/${DRAFT_ID}`)
  })
})
