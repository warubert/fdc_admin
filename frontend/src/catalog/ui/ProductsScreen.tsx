'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadProductPage } from '../application/productThunks'
import { isBeyondOffsetLimit, parsePageParam } from '../domain/listPagination'
import type { ProductStatus } from '../domain/product'
import { PRODUCT_PAGE_SIZE, parseStatusParam } from '../domain/productPagination'
import { productFirstPageApplied, productListApplied } from '../state/productsSlice'
import {
  selectCanReadProducts,
  selectCanWriteProducts,
  selectProductList,
  selectProductListRequired,
} from '../state/productSelectors'
import { CATALOG_MESSAGE_CLASS, MESSAGE_LINK_CLASS } from './catalogStyles'
import { ListPagination } from './ListPagination'
import { ProductFormDialog, type ProductSaved } from './ProductFormDialog'
import { productErrorMessage } from './productMessages'
import { PRODUCTS_PATH, productHref, productsHref } from './productsRoute'
import { ProductStatusFilter } from './ProductStatusFilter'
import { ProductTable } from './ProductTable'

/** Área "Produtos": lista paginada e filtrada pelo endereço (contracts/ui-routes.md). */
export function ProductsScreen() {
  const canRead = useAppSelector(selectCanReadProducts)
  if (!canRead) return <AccessDenied />
  return <ProductsContent />
}

function NewProductButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className={buttonClass({ variant: 'primary' })} onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      Novo produto
    </button>
  )
}

function ProductsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canWrite = useAppSelector(selectCanWriteProducts)
  const list = useAppSelector(selectProductList)
  const listRequired = useAppSelector(selectProductListRequired)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [creating, setCreating] = useState(false)

  const pageParam = parsePageParam(searchParams.get('pagina'))
  const statusParam = parseStatusParam(searchParams.get('estado'))
  const page = pageParam.page
  const status = statusParam.status
  const normalized = pageParam.normalized || statusParam.normalized
  // Após a troca de loja a lista recomeça na página 1 sem filtro (FR-026): nada é consultado
  // com o endereço antigo. Durante a troca a lista fica inerte.
  const pendingFirstPage = list.firstPageRequired
  const onFirstPage = page === 1 && status === null
  const beyondLimit = isBeyondOffsetLimit(page, PRODUCT_PAGE_SIZE)
  const blocked = switching || normalized || (pendingFirstPage && !onFirstPage) || beyondLimit

  // Quem está na lista já cumpriu o "voltar à lista" de uma troca de loja (inclusive a seleção
  // da loja no login); sem descartar o sinal aqui, o primeiro produto aberto voltaria à lista.
  useEffect(() => {
    if (!switching && listRequired) dispatch(productListApplied())
  }, [switching, listRequired, dispatch])

  useEffect(() => {
    if (switching) return
    if (normalized || (pendingFirstPage && !onFirstPage)) router.replace(PRODUCTS_PATH)
    else if (pendingFirstPage) dispatch(productFirstPageApplied())
  }, [switching, normalized, pendingFirstPage, onFirstPage, router, dispatch])

  const reload = useCallback(() => {
    void dispatch(loadProductPage({ page, status }))
  }, [dispatch, page, status])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload])

  const navigate = (target: number) =>
    router.push(productsHref({ page: target, status }), { scroll: false })
  const changeFilter = (next: ProductStatus | null) =>
    router.push(productsHref({ page: 1, status: next }), { scroll: false })
  const openCreate = () => setCreating(true)
  // Criado: a página do produto mostra "Produto criado." (aviso guardado no slice).
  const handleCreated = ({ id }: ProductSaved) => {
    setCreating(false)
    router.push(productHref(id))
  }

  const { status: loadStatus, items, error } = list
  const current = list.page === page && list.statusFilter === status
  const loading = loadStatus === 'loading' || loadStatus === 'idle' || !current
  const failed = loadStatus === 'failed' && current
  const initialLoading = !beyondLimit && loading && items.length === 0 && !failed

  let body: ReactNode
  if (beyondLimit) {
    body = <EndOfList status={status} />
  } else if (failed) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{error ? productErrorMessage('query', error).text : ''}</p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (loading && items.length === 0) {
    // Anunciado pela região de status da página.
    body = null
  } else if (!loading && items.length === 0 && page === 1 && status === null) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>Nenhum produto cadastrado.</p>
        {canWrite && <NewProductButton onClick={openCreate} />}
      </div>
    )
  } else if (!loading && items.length === 0 && page === 1) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>Nenhum produto neste estado.</p>
        <Link href={PRODUCTS_PATH} className={MESSAGE_LINK_CLASS}>
          Ver todos
        </Link>
      </div>
    )
  } else if (!loading && items.length === 0) {
    body = <EndOfList status={status} />
  } else {
    body = (
      <div className="mt-5 aria-busy:opacity-60" aria-busy={loading || undefined}>
        <ProductTable items={items} />
        <ListPagination
          label="Paginação dos produtos"
          page={page}
          itemCount={items.length}
          pageSize={PRODUCT_PAGE_SIZE}
          loading={loading}
          onNavigate={navigate}
        />
      </div>
    )
  }

  return (
    <section>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className={eyebrowClass}>CATÁLOGO</p>
          <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
            Produtos
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <ProductStatusFilter value={status} onChange={changeFilter} disabled={switching} />
          {canWrite && <NewProductButton onClick={openCreate} />}
        </div>
      </header>
      {/* Região de status única da página: carregamento inicial e avisos de sucesso. */}
      <p className={CATALOG_MESSAGE_CLASS} role="status" aria-live="polite">
        {initialLoading ? 'Carregando produtos…' : ''}
      </p>
      {body}
      {/* Só quem tem escrita abre o diálogo; ele continua visível se a recarga após um 403
          retirar a escrita, com a mensagem e os dados. */}
      {creating && (
        <ProductFormDialog
          mode="create"
          onClose={() => setCreating(false)}
          onSaved={handleCreated}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}

function EndOfList({ status }: { status: ProductStatus | null }) {
  return (
    <div className={CATALOG_MESSAGE_CLASS}>
      <p>Não há mais produtos.</p>
      <Link href={productsHref({ page: 1, status })} className={MESSAGE_LINK_CLASS}>
        Ir para a primeira página
      </Link>
    </div>
  )
}
