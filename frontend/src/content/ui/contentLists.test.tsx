// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  collectionSummary,
  createFakeStorefrontGateway,
  domain,
  storefrontOk,
} from '../../storefront/application/testing/fakeStorefrontGateway'
import { CollectionsScreen } from '../../storefront/ui/CollectionsScreen'
import { SettingsScreen } from '../../storefront/ui/SettingsScreen'
import {
  banner,
  contentOk,
  createFakeContentGateway,
  page,
} from '../application/testing/fakeContentGateway'
import { BannersScreen } from './BannersScreen'
import { PagesScreen } from './PagesScreen'
import { ALL_STOREFRONT, renderContent } from './testing/renderContent'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({}),
  usePathname: () => '/vitrine/paginas',
  useSearchParams: () => new URLSearchParams(),
}))

afterEach(cleanup)

const lists: [string, ReactElement][] = [
  ['Páginas', <PagesScreen key="p" />],
  ['Banners', <BannersScreen key="b" />],
  ['Coleções', <CollectionsScreen key="c" />],
  ['Domínios', <SettingsScreen key="d" />],
]

describe('listas da vitrine', () => {
  it.each(lists)('%s: cada célula leva o rótulo da coluna', async (name, ui) => {
    const contentGateway = createFakeContentGateway()
    contentGateway.respond('listPages', contentOk([page()]))
    contentGateway.respond('listBanners', contentOk([banner()]))
    const storefrontGateway = createFakeStorefrontGateway()
    storefrontGateway.respond('listCollections', storefrontOk([collectionSummary()]))
    storefrontGateway.respond('listDomains', storefrontOk([domain()]))
    await renderContent(ui, { contentGateway, storefrontGateway, permissions: ALL_STOREFRONT })

    const table = await screen.findByRole('table', { name })
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((header) => header.textContent)
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(1)
    const cells = within(rows[0]).getAllByRole('cell')
    expect(cells.map((cell) => cell.getAttribute('data-label'))).toEqual(headers)
  })
})
