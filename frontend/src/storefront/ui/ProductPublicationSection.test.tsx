// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeStorefrontGateway,
  PRODUCT_ID,
  publication,
  publishedPublication,
  storefrontFail,
  storefrontOk,
  type FakeStorefrontGateway,
} from '../application/testing/fakeStorefrontGateway'
import type { ProductPublication, PublicationCatalogStatus } from '../domain/publication'
import { ProductPublicationSection } from './ProductPublicationSection'
import { READ, renderStorefront, switchStore } from './testing/renderStorefront'

beforeEach(() => vi.stubEnv('TZ', 'America/Sao_Paulo'))
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

const onStatus = vi.fn()

function Harness({ initial }: { initial: PublicationCatalogStatus }) {
  const [catalogStatus, setCatalogStatus] = useState(initial)
  return (
    <>
      <button type="button" onClick={() => setCatalogStatus('archived')}>
        Arquivar no catálogo
      </button>
      <ProductPublicationSection
        productId={PRODUCT_ID}
        productName="Camiseta"
        catalogStatus={catalogStatus}
        onStatus={onStatus}
      />
    </>
  )
}

async function render(
  storefrontGateway: FakeStorefrontGateway = createFakeStorefrontGateway(),
  {
    permissions,
    catalogStatus = 'active',
  }: { permissions?: string[]; catalogStatus?: PublicationCatalogStatus } = {},
) {
  onStatus.mockReset()
  return renderStorefront(<Harness initial={catalogStatus} />, {
    storefrontGateway,
    ...(permissions && { permissions }),
  })
}

const gatewayWith = (state: ProductPublication) =>
  createFakeStorefrontGateway({ getPublication: storefrontOk(state) })
const section = () => screen.getByRole('region', { name: 'Vitrine' })
const publishButton = () => screen.queryByRole('button', { name: 'Publicar na vitrine' })
const unpublishButton = () => screen.queryByRole('button', { name: 'Retirar da vitrine' })

describe('ProductPublicationSection — estados', () => {
  it('carregando', async () => {
    const pending = deferred<Result<ProductPublication>>()
    await render(createFakeStorefrontGateway({ getPublication: () => pending.promise }))
    expect(within(section()).getByText('Carregando o estado na vitrine…')).toBeTruthy()
    expect(publishButton()).toBeNull()
  })

  it('não publicado e ativo oferece a publicação', async () => {
    await render()
    expect(await screen.findByText('Não publicado')).toBeTruthy()
    expect(screen.getByText('O produto não aparece na loja pública.')).toBeTruthy()
    expect(publishButton()).toBeTruthy()
    expect(unpublishButton()).toBeNull()
  })

  it.each(['draft', 'archived'] as const)(
    'não publicado e %s explica e não oferece publicar',
    async (catalogStatus) => {
      await render(gatewayWith(publication({ catalogStatus })), { catalogStatus })
      expect(await screen.findByText('Só um produto ativo pode ser publicado.')).toBeTruthy()
      expect(publishButton()).toBeNull()
      expect(unpublishButton()).toBeNull()
    },
  )

  it('publicado e visível mostra a data local e a retirada', async () => {
    await render(gatewayWith(publishedPublication()))
    expect(await screen.findByText('Publicado e visível')).toBeTruthy()
    expect(screen.getByText('Publicado em 28/12/2026, 23:37.')).toBeTruthy()
    expect(unpublishButton()).toBeTruthy()
    expect(publishButton()).toBeNull()
  })

  it('publicado e oculto explica e mantém a retirada', async () => {
    await render(gatewayWith(publishedPublication({ catalogStatus: 'archived', visible: false })), {
      catalogStatus: 'archived',
    })
    expect(await screen.findByText('Publicado, mas oculto na loja')).toBeTruthy()
    expect(
      screen.getByText(
        'O produto não está ativo no catálogo; volta a aparecer quando for ativado.',
      ),
    ).toBeTruthy()
    expect(screen.getByText('Publicado em 28/12/2026, 23:37.')).toBeTruthy()
    expect(unpublishButton()).toBeTruthy()
  })

  it.each([publication(), publishedPublication()])(
    'só leitura não oferece ações (published=$published)',
    async (state) => {
      await render(gatewayWith(state), { permissions: READ })
      await screen.findByText(state.published ? 'Publicado e visível' : 'Não publicado')
      expect(within(section()).queryAllByRole('button')).toHaveLength(0)
    },
  )

  it('erro de leitura permite tentar de novo', async () => {
    const storefrontGateway = createFakeStorefrontGateway({
      getPublication: storefrontFail('unavailable'),
    })
    const { user } = await render(storefrontGateway)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente novamente em instantes.',
    )
    storefrontGateway.respond('getPublication', storefrontOk(publication()))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Não publicado')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('ProductPublicationSection — publicar e retirar', () => {
  it('publica uma única vez, com o botão bloqueado, e avisa', async () => {
    const pending = deferred<Result<ProductPublication>>()
    const storefrontGateway = createFakeStorefrontGateway({ publish: () => pending.promise })
    const { user } = await render(storefrontGateway)
    const button = await screen.findByRole('button', { name: 'Publicar na vitrine' })
    await user.dblClick(button)
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(storefrontGateway.calls.publish).toEqual([PRODUCT_ID])
    await act(async () => pending.resolve(storefrontOk(publishedPublication())))
    expect(screen.getByText('Publicado e visível')).toBeTruthy()
    expect(onStatus).toHaveBeenLastCalledWith('Produto publicado na vitrine.')
  })

  it('retira após a confirmação e avisa', async () => {
    const storefrontGateway = gatewayWith(publishedPublication())
    const { user } = await render(storefrontGateway)
    await user.click(await screen.findByRole('button', { name: 'Retirar da vitrine' }))
    expect(storefrontGateway.calls.unpublish).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Retirar' }))
    expect(await screen.findByText('Não publicado')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onStatus).toHaveBeenLastCalledWith('Produto retirado da vitrine.')
  })

  it('product_not_publishable mostra a mensagem própria e relê', async () => {
    const storefrontGateway = createFakeStorefrontGateway({
      publish: storefrontFail('conflict', 'product_not_publishable'),
    })
    const { user } = await render(storefrontGateway)
    const button = await screen.findByRole('button', { name: 'Publicar na vitrine' })
    storefrontGateway.respond(
      'getPublication',
      storefrontOk(publication({ catalogStatus: 'archived' })),
    )
    await user.click(button)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Só um produto ativo pode ser publicado. O estado foi atualizado.',
    )
    expect(await screen.findByText('Só um produto ativo pode ser publicado.')).toBeTruthy()
    expect(storefrontGateway.calls.getPublication).toHaveLength(2)
  })

  it('invalid_transition fecha o diálogo, mostra a mensagem e relê', async () => {
    const storefrontGateway = createFakeStorefrontGateway({
      getPublication: storefrontOk(publishedPublication()),
      unpublish: storefrontFail('conflict', 'invalid_transition'),
    })
    const { user } = await render(storefrontGateway)
    await user.click(await screen.findByRole('button', { name: 'Retirar da vitrine' }))
    storefrontGateway.respond('getPublication', storefrontOk(publication()))
    await user.click(screen.getByRole('button', { name: 'Retirar' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'O produto já não estava publicado. O estado foi atualizado.',
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText('Não publicado')).toBeTruthy()
    expect(storefrontGateway.calls.getPublication).toHaveLength(2)
  })

  it('falha ao publicar mantém o botão para nova tentativa', async () => {
    const storefrontGateway = createFakeStorefrontGateway({
      publish: storefrontFail('unavailable'),
    })
    const { user } = await render(storefrontGateway)
    await user.click(await screen.findByRole('button', { name: 'Publicar na vitrine' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente novamente em instantes.',
    )
    expect(publishButton()?.hasAttribute('disabled')).toBe(false)
    expect(storefrontGateway.calls.getPublication).toHaveLength(1)
  })
})

describe('ProductPublicationSection — catálogo e loja', () => {
  it('relê quando o estado do produto no catálogo muda', async () => {
    const storefrontGateway = gatewayWith(publishedPublication())
    const { user } = await render(storefrontGateway)
    await screen.findByText('Publicado e visível')
    storefrontGateway.respond(
      'getPublication',
      storefrontOk(publishedPublication({ catalogStatus: 'archived', visible: false })),
    )
    await user.click(screen.getByRole('button', { name: 'Arquivar no catálogo' }))
    expect(await screen.findByText('Publicado, mas oculto na loja')).toBeTruthy()
    expect(storefrontGateway.calls.getPublication).toHaveLength(2)
  })

  it('a troca de loja descarta a resposta pendente', async () => {
    const late = deferred<Result<ProductPublication>>()
    let calls = 0
    const storefrontGateway = createFakeStorefrontGateway({
      getPublication: () => (calls++ === 0 ? late.promise : storefrontOk(publication())),
    })
    const { store } = await render(storefrontGateway)
    await switchStore(store)
    await screen.findByText('Não publicado')
    await act(async () => late.resolve(storefrontOk(publishedPublication())))
    expect(screen.queryByText('Publicado e visível')).toBeNull()
  })

  it('durante a troca de loja as ações ficam desabilitadas e nada é consultado', async () => {
    const storefrontGateway = createFakeStorefrontGateway()
    const { store, gateway } = await render(storefrontGateway)
    await screen.findByRole('button', { name: 'Publicar na vitrine' })
    gateway.respond('selectTenant', () => deferred<never>().promise)
    await switchStore(store)
    for (const button of within(section()).queryAllByRole('button')) {
      expect(button.hasAttribute('disabled')).toBe(true)
    }
    await waitFor(() => expect(storefrontGateway.calls.getPublication).toHaveLength(1))
  })
})
