// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkCenter } from '../application/workCenterThunks'
import {
  createFakeWorkCenterGateway,
  failResult,
  okResult,
  workCenter,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import { WorkCenterDetailScreen } from './WorkCenterDetailScreen'
import {
  READ,
  renderResources,
  resetNavigation,
  type ResourcesNavigation,
} from './testing/renderResources'

const navigation = vi.hoisted((): ResourcesNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/recursos/centros',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { centroId: WORK_CENTER_ID }))
afterEach(cleanup)

const render = (options: Parameters<typeof renderResources>[1] = {}) =>
  renderResources(<WorkCenterDetailScreen />, options)

describe('WorkCenterDetailScreen — dados', () => {
  it('mostra nome, código, descrição, estado e volta à lista', async () => {
    await render({
      workCenterGateway: createFakeWorkCenterGateway({ get: okResult(workCenter()) }),
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Costura' })).toBeTruthy()
    expect(screen.getByText('COST')).toBeTruthy()
    expect(screen.getByText('Linha de costura')).toBeTruthy()
    expect(screen.getByText('Ativo')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Voltar aos centros de trabalho' }).getAttribute('href'),
    ).toBe('/recursos/centros')
  })

  it('descrição ausente mostra "Sem descrição"', async () => {
    await render({
      workCenterGateway: createFakeWorkCenterGateway({
        get: okResult(workCenter({ description: null })),
      }),
    })
    expect(await screen.findByText('Sem descrição')).toBeTruthy()
  })

  it('mostra carregamento acessível', async () => {
    await render()
    expect(screen.getByRole('status').textContent).toBe('Carregando centro de trabalho…')
  })

  it('id inválido não consulta e mostra a indisponibilidade', async () => {
    resetNavigation(navigation, { centroId: 'nao-e-uuid' })
    const gw = createFakeWorkCenterGateway()
    await render({ workCenterGateway: gw })
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
    expect(gw.calls.get).toHaveLength(0)
  })

  it('404 mostra a indisponibilidade com volta à lista', async () => {
    await render({
      workCenterGateway: createFakeWorkCenterGateway({ get: failResult('not_found') }),
    })
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos centros de trabalho' })).toBeTruthy()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeWorkCenterGateway({ get: failResult('network') })
    const { user } = await render({ workCenterGateway: gw })
    expect(await screen.findByText('Não foi possível carregar. Tente novamente.')).toBeTruthy()
    gw.respond('get', okResult(workCenter()))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Costura' })).toBeTruthy()
  })

  it('sem resources.read mostra acesso negado e não consulta', async () => {
    const gw = createFakeWorkCenterGateway()
    await render({ permissions: ['resources.employees.read'], workCenterGateway: gw })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(gw.calls.get).toHaveLength(0)
  })

  it('o aviso de criação aparece uma única vez', async () => {
    const gw = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    const first = await render({
      workCenterGateway: gw,
      // O aviso é gravado pela criação (lista) antes da navegação para a página do centro.
      beforeRender: (store) => {
        store.dispatch(
          createWorkCenter.fulfilled(workCenter(), 'r1', {
            name: 'a',
            code: 'b',
            description: null,
          }),
        )
      },
    })
    expect((await screen.findByRole('status')).textContent).toBe('Centro de trabalho criado.')
    // Lido o aviso, ele sai do estado: uma nova abertura da página não o repete.
    expect(first.store.getState().workCenters.notice).toBeNull()
  })
})

describe('WorkCenterDetailScreen — ações', () => {
  const withManage = () => createFakeWorkCenterGateway({ get: okResult(workCenter()) })

  it('sem resources.manage não há ações', async () => {
    await render({ permissions: READ, workCenterGateway: withManage() })
    await screen.findByRole('heading', { level: 1, name: 'Costura' })
    for (const name of ['Editar', 'Inativar', 'Reativar']) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
  })

  it('edita com substituição completa e anuncia o sucesso', async () => {
    const gw = withManage()
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar centro de trabalho' })
    const description = within(dialog).getByLabelText(/^Descrição/)
    expect((within(dialog).getByLabelText(/^Código/) as HTMLInputElement).value).toBe('COST')
    await user.clear(description)
    await user.type(description, 'Nova descrição')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.update).toEqual([
      [WORK_CENTER_ID, { name: 'Costura', code: 'COST', description: 'Nova descrição' }],
    ])
    expect(screen.getByRole('status').textContent).toBe('Centro de trabalho atualizado.')
    expect(screen.getByText('Nova descrição')).toBeTruthy()
  })

  it('descrição apagada é enviada como nula', async () => {
    const gw = withManage()
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar centro de trabalho' })
    await user.clear(within(dialog).getByLabelText(/^Descrição/))
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(gw.calls.update).toHaveLength(1))
    expect(gw.calls.update[0][1].description).toBeNull()
  })

  it('código repetido na edição aparece junto ao campo', async () => {
    const gw = createFakeWorkCenterGateway({
      get: okResult(workCenter()),
      update: failResult('conflict', 'duplicate_code'),
    })
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar centro de trabalho' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(
      await within(dialog).findByText('Já existe um centro de trabalho com esse código.'),
    ).toBeTruthy()
  })

  it('404 ao salvar reconsulta o centro e, se sumiu, mostra a indisponibilidade', async () => {
    const gw = createFakeWorkCenterGateway({
      get: okResult(workCenter()),
      update: failResult('not_found'),
    })
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar centro de trabalho' })
    gw.respond('get', failResult('not_found'))
    const loads = gw.calls.get.length
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.get.length).toBeGreaterThan(loads)
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
  })

  it('inativar pede confirmação com o texto de consequências e anuncia o sucesso', async () => {
    const gw = withManage()
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Inativar centro de trabalho?' })
    expect(within(dialog).getByText(/continua consultável/)).toBeTruthy()
    expect(within(dialog).getByText(/não receberá taxas novas/)).toBeTruthy()
    expect(within(dialog).getByText(/máquinas e as taxas existentes não mudam/)).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.setStatus).toEqual([[WORK_CENTER_ID, 'inactive']])
    expect(screen.getByRole('status').textContent).toBe('Centro de trabalho inativado.')
    expect(screen.getByText('Inativo')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reativar' })).toBeTruthy()
  })

  it('reativar confirma e anuncia o sucesso', async () => {
    const gw = createFakeWorkCenterGateway({ get: okResult(workCenter({ status: 'inactive' })) })
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Reativar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reativar centro de trabalho?' })
    await user.click(within(dialog).getByRole('button', { name: 'Reativar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.setStatus).toEqual([[WORK_CENTER_ID, 'active']])
    expect(screen.getByRole('status').textContent).toBe('Centro de trabalho reativado.')
  })

  it('resultado incerto na mudança de estado não repete, mantém o estado e recarrega', async () => {
    const gw = createFakeWorkCenterGateway({
      get: okResult(workCenter()),
      setStatus: failResult('network'),
    })
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog')
    const loads = gw.calls.get.length
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    expect(
      await within(dialog).findByText(
        'Não foi possível confirmar se a alteração foi salva. Recarregue para conferir antes de tentar de novo.',
      ),
    ).toBeTruthy()
    expect(gw.calls.setStatus).toHaveLength(1)
    expect(gw.calls.get.length).toBeGreaterThan(loads)
    expect(screen.getByText('Ativo')).toBeTruthy()
  })

  it('404 na mudança de estado mostra a indisponibilidade', async () => {
    const gw = createFakeWorkCenterGateway({
      get: okResult(workCenter()),
      setStatus: failResult('not_found'),
    })
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    gw.respond('get', failResult('not_found'))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Inativar' }),
    )
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
  })
})

describe('WorkCenterDetailScreen — taxa de mão de obra', () => {
  it('monta a seção com resources.read e inventory.costs.read', async () => {
    const gw = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    await render({ permissions: ['resources.read', 'inventory.costs.read'], workCenterGateway: gw })
    expect(await screen.findByRole('heading', { name: 'Taxa de mão de obra' })).toBeTruthy()
    expect(await screen.findByText('Sem taxa vigente')).toBeTruthy()
    expect(gw.calls.listLaborRates).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
  })

  it('sem inventory.costs.read não há seção nem consulta de taxas', async () => {
    const gw = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    await render({ permissions: READ, workCenterGateway: gw })
    await screen.findByRole('heading', { level: 1, name: 'Costura' })
    expect(screen.queryByRole('heading', { name: 'Taxa de mão de obra' })).toBeNull()
    expect(gw.calls.listLaborRates).toHaveLength(0)
    expect(gw.calls.getEffectiveLaborRate).toHaveLength(0)
  })

  it('centro inativo explica que não recebe taxas novas', async () => {
    const gw = createFakeWorkCenterGateway({ get: okResult(workCenter({ status: 'inactive' })) })
    await render({ workCenterGateway: gw })
    expect(await screen.findByText('Centros inativos não recebem taxas novas.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
  })

  it('o aviso de taxa incluída aparece na região de status da página', async () => {
    const gw = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    const { user } = await render({ workCenterGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Incluir taxa' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Valor por hora (R$)'), {
      target: { value: '30' },
    })
    fireEvent.change(within(dialog).getByLabelText('Início da vigência'), {
      target: { value: '2027-01-01' },
    })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Taxa incluída.'))
  })
})
