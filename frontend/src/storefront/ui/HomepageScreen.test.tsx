// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockSortableRects, moveByKeyboard } from '../../shared/ui/testing/sortableRects'
import {
  collectionSummary,
  COLLECTION_ID,
  createFakeStorefrontGateway,
  homepage,
  publishedProduct,
  section,
  storefrontFail,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import type { Section } from '../domain/homepage'
import { HomepageScreen } from './HomepageScreen'
import { READ, READ_MANAGE, renderStorefront } from './testing/renderStorefront'

beforeEach(() => {
  mockSortableRects()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const sections: Section[] = [
  { id: 'a', position: 0, kind: 'hero_banners', bannerPlacement: 'home_hero' },
  {
    id: 'b',
    position: 1,
    kind: 'featured_collection',
    collectionId: COLLECTION_ID,
    title: null,
  },
  { id: 'c', position: 2, kind: 'featured_products', productIds: ['x', 'y'], title: null },
  { id: 'd', position: 3, kind: 'text', title: null, body: 'Frete grátis' },
]

async function show(data = homepage({ draftSections: sections }), permissions = READ_MANAGE) {
  const storefrontGateway = createFakeStorefrontGateway()
  storefrontGateway.respond('getHomepage', storefrontOk(data))
  storefrontGateway.respond('listCollections', storefrontOk([collectionSummary()]))
  return renderStorefront(<HomepageScreen />, { storefrontGateway, permissions })
}

const draft = () => screen.findByRole('list', { name: 'Seções do rascunho' })
const rows = () =>
  within(screen.getByRole('list', { name: 'Seções do rascunho' }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('span')?.textContent)
const dialog = () => within(screen.getByRole('dialog'))

describe('HomepageScreen', () => {
  it('mostra rascunho e publicado com os resumos', async () => {
    await show()
    await draft()
    await waitFor(() => expect(rows()[1]).toBe('Coleção em destaque — Verão'))
    expect(rows()).toEqual([
      'Banners — Principal da home',
      'Coleção em destaque — Verão',
      'Produtos em destaque — 2 produtos',
      'Texto — Frete grátis',
    ])
    expect(screen.getByText('Rascunho (4 de 30 seções)')).toBeTruthy()
    expect(
      within(screen.getByRole('region', { name: 'Publicado' })).getByText('Nunca publicado.'),
    ).toBeTruthy()
  })

  it('sem seções publicar fica indisponível; 30 seções bloqueiam acrescentar', async () => {
    await show(homepage())
    expect(await screen.findByText('Nenhuma seção no rascunho.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Publicar' })).toHaveProperty('disabled', true)
    cleanup()
    const full = Array.from({ length: 30 }, (_, i) => section({ id: `s${i}`, position: i }))
    await show(homepage({ draftSections: full }))
    expect(await screen.findByRole('button', { name: 'Acrescentar seção' })).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByText('A homepage aceita no máximo 30 seções.')).toBeTruthy()
  })

  it('reordena por teclado e salva', async () => {
    const { user, storefrontGateway } = await show()
    await draft()
    await moveByKeyboard(user, screen.getAllByRole('button', { name: /^Mover Banners/ })[0], 1)
    await user.click(screen.getByRole('button', { name: 'Salvar ordem' }))
    expect(storefrontGateway.calls.reorderSections[0]).toEqual([['b', 'a', 'c', 'd']])
  })

  it('exclui com confirmação e publica', async () => {
    const { user, storefrontGateway } = await show()
    await draft()
    await user.click(screen.getByRole('button', { name: 'Excluir Banners — Principal da home' }))
    expect(storefrontGateway.calls.deleteSection).toHaveLength(0)
    await user.click(dialog().getByRole('button', { name: 'Excluir' }))
    expect(storefrontGateway.calls.deleteSection[0]).toEqual(['a'])
    await waitFor(() => expect(rows()).toHaveLength(3))
    await user.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(await screen.findByText('Situação: Publicada')).toBeTruthy()
  })

  it.each([
    ['publishHomepage', 'homepage_empty', 'Acrescente ao menos uma seção antes de publicar.'],
  ] as const)('mensagem de %s', async (method, reason, message) => {
    const { user, storefrontGateway } = await show()
    storefrontGateway.respond(method, storefrontFail('conflict', reason))
    await user.click(await screen.findByRole('button', { name: 'Publicar' }))
    expect((await screen.findByRole('alert')).textContent).toBe(message)
  })

  it('criação ambígua mostra a mensagem', async () => {
    const { user, storefrontGateway } = await show()
    storefrontGateway.respond('createSection', storefrontFail('network'))
    await user.click(await screen.findByRole('button', { name: 'Acrescentar seção' }))
    await user.click(dialog().getByRole('button', { name: 'Salvar seção' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível confirmar a criação. Confira as seções antes de tentar de novo.',
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(storefrontGateway.calls.createSection).toHaveLength(1)
    expect(storefrontGateway.calls.getHomepage).toHaveLength(2)
  })

  it('quem só lê vê os nomes dos produtos destacados e a marca de fora da loja', async () => {
    const featured: Section = {
      id: 'c',
      position: 0,
      kind: 'featured_products',
      productIds: ['x', 'y'],
      title: null,
    }
    const storefrontGateway = createFakeStorefrontGateway({
      listPublished: storefrontOk({
        total: 2,
        items: [
          publishedProduct({ productId: 'x', name: 'Camiseta', visible: true }),
          publishedProduct({ productId: 'y', name: 'Boné', visible: false }),
        ],
      }),
    })
    storefrontGateway.respond(
      'getHomepage',
      storefrontOk(
        homepage({
          status: 'published',
          draftSections: [featured],
          publishedSections: [featured],
        }),
      ),
    )
    await renderStorefront(<HomepageScreen />, { storefrontGateway, permissions: READ })
    expect(await screen.findAllByText('Camiseta, Boné (não aparece na loja)')).toHaveLength(2)
  })

  it('auditor só lê', async () => {
    await show(homepage({ draftSections: sections }), READ)
    await draft()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
