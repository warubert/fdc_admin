// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ResourcesIndexScreen } from './ResourcesIndexScreen'
import { ResourcesNav } from './ResourcesNav'
import {
  ALL,
  READ,
  renderResources,
  resetNavigation,
  type ResourcesNavigation,
} from './testing/renderResources'

const navigation = vi.hoisted((): ResourcesNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/recursos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const links = () =>
  within(screen.getByRole('navigation', { name: 'Recursos' }))
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')])

describe('ResourcesNav', () => {
  it('com todas as permissões mostra as quatro entradas', async () => {
    await renderResources(<ResourcesNav />, { permissions: ALL })
    expect(links()).toEqual([
      ['Centros de trabalho', '/recursos/centros'],
      ['Máquinas', '/recursos/maquinas'],
      ['Funções', '/recursos/funcoes'],
      ['Colaboradores', '/recursos/colaboradores'],
    ])
  })

  it('só resources.read esconde colaboradores', async () => {
    await renderResources(<ResourcesNav />, { permissions: READ })
    expect(links().map(([label]) => label)).toEqual(['Centros de trabalho', 'Máquinas', 'Funções'])
  })

  it('só resources.employees.read mostra só colaboradores', async () => {
    await renderResources(<ResourcesNav />, { permissions: ['resources.employees.read'] })
    expect(links().map(([label]) => label)).toEqual(['Colaboradores'])
  })

  it('marca a entrada atual com aria-current, inclusive em sub-rotas', async () => {
    resetNavigation(navigation, { path: '/recursos/centros/abc' })
    await renderResources(<ResourcesNav />)
    expect(
      screen.getByRole('link', { name: 'Centros de trabalho' }).getAttribute('aria-current'),
    ).toBe('page')
    expect(screen.getByRole('link', { name: 'Máquinas' }).getAttribute('aria-current')).toBeNull()
  })
})

describe('ResourcesIndexScreen', () => {
  it('leva à primeira entrada permitida', async () => {
    await renderResources(<ResourcesIndexScreen />, { permissions: READ })
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'))
  })

  it('só com colaboradores leva a colaboradores', async () => {
    await renderResources(<ResourcesIndexScreen />, { permissions: ['resources.employees.read'] })
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/colaboradores'),
    )
  })

  it('sem nenhuma entrada mostra a mensagem de permissão e não navega', async () => {
    await renderResources(<ResourcesIndexScreen />, { permissions: ['materials.read'] })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })
})
