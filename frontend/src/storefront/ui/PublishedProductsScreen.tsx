'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, type ReactNode } from 'react'
import { isBeyondOffsetLimit, parsePageParam } from '../../catalog/domain/listPagination'
import {
  CATALOG_MESSAGE_CLASS,
  MESSAGE_LINK_CLASS,
  SECTION_TITLE_CLASS,
} from '../../catalog/ui/catalogStyles'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadPublishedProducts } from '../application/publicationThunks'
import { PUBLISHED_PAGE_SIZE } from '../domain/publication'
import { selectCanReadStorefront, selectPublishedProducts } from '../state/storefrontSelectors'
import { PublishedProductList } from './PublishedProductList'
import { storefrontErrorMessage } from './storefrontMessages'
import { STOREFRONT_PATH, storefrontHref } from './storefrontRoute'

/** Área "Vitrine": produtos publicados (contracts/ui-routes.md). */
export function PublishedProductsScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  if (!canRead) return <AccessDenied />
  return <PublishedProductsContent />
}

function PublishedProductsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const list = useAppSelector(selectPublishedProducts)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  const { page, normalized } = parsePageParam(searchParams.get('pagina'))
  // Após a troca de loja a lista recomeça na página 1: nada é consultado com o endereço antigo.
  const redirect = normalized || (list.firstPageRequired && page !== 1)
  const beyondLimit = isBeyondOffsetLimit(page, PUBLISHED_PAGE_SIZE)
  const blocked = switching || redirect || beyondLimit

  useEffect(() => {
    if (!switching && redirect) router.replace(STOREFRONT_PATH)
  }, [switching, redirect, router])

  const reload = useCallback(() => {
    void dispatch(loadPublishedProducts({ page }))
  }, [dispatch, page])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload, contextVersion])

  const current = list.page === page
  const items = current ? list.items : []
  const loading = list.status === 'idle' || list.status === 'loading' || !current
  const failed = list.status === 'failed' && current
  const ready = list.status === 'ready' && current

  let body: ReactNode = null
  if (beyondLimit || (ready && items.length === 0 && page > 1)) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>Não há mais produtos.</p>
        <Link href={STOREFRONT_PATH} className={MESSAGE_LINK_CLASS}>
          Ir para a primeira página
        </Link>
      </div>
    )
  } else if (failed) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{storefrontErrorMessage(list.error ?? { kind: 'unexpected' })}</p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (ready && items.length === 0) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>
          Nenhum produto publicado. A loja pública não mostra nenhum produto; publique-os pela
          página de cada produto.
        </p>
      </div>
    )
  } else if (items.length > 0) {
    body = (
      <div className="mt-4 aria-busy:opacity-60" aria-busy={loading || undefined}>
        <p className="mb-3 text-sm text-ink-soft">
          {list.total === 1 ? '1 produto publicado' : `${list.total} produtos publicados`}
        </p>
        <PublishedProductList items={items} />
        <ListPagination
          label="Paginação dos produtos publicados"
          page={page}
          // O servidor informa o total: só há próxima se restarem itens depois desta página.
          itemCount={page * PUBLISHED_PAGE_SIZE < list.total ? PUBLISHED_PAGE_SIZE : 0}
          pageSize={PUBLISHED_PAGE_SIZE}
          loading={loading}
          onNavigate={(target) => router.push(storefrontHref(target), { scroll: false })}
        />
      </div>
    )
  }

  return (
    <section>
      <header className="border-b border-line pb-6">
        <p className={eyebrowClass}>LOJA</p>
        <h1 className={pageTitleClass}>Vitrine</h1>
      </header>
      <h2 className={`mt-6 ${SECTION_TITLE_CLASS}`}>Produtos publicados</h2>
      <p className={CATALOG_MESSAGE_CLASS} role="status" aria-live="polite">
        {!beyondLimit && loading && items.length === 0 && !failed
          ? 'Carregando produtos publicados…'
          : ''}
      </p>
      {body}
    </section>
  )
}
