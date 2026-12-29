// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  collectionSummary,
  createFakeStorefrontGateway,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import { CollectionsScreen } from './CollectionsScreen'
import { READ, READ_MANAGE, renderStorefront } from './testing/renderStorefront'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/vitrine/colecoes',
}))

afterEach(cleanup)

async function show(items = [collectionSummary({ productCount: 3 })], permissions = READ_MANAGE) {
  const storefrontGateway = createFakeStorefrontGateway({})
  storefrontGateway.respond('listCollections', storefrontOk(items))
  return renderStorefront(<CollectionsScreen />, { storefrontGateway, permissions })
}

describe('CollectionsScreen', () => {
  it('lista com quantidade e situação', async () => {
    await show()
    const row = within((await screen.findByRole('link', { name: 'Verão' })).closest('tr')!)
    expect(row.getByText('/verao')).toBeTruthy()
    expect(row.getByText('3')).toBeTruthy()
    expect(row.getByText('Rascunho')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Nova coleção' })).toBeTruthy()
  })

  it('vazio, sem criação para o auditor', async () => {
    await show([], READ)
    expect(await screen.findByText('Nenhuma coleção ainda.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Nova coleção' })).toBeNull()
  })
})
