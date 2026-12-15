'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadCategoryIndex, loadCategoryPage } from '../application/categoryThunks'
import type { Category } from '../domain/category'
import { pageAfterDelete, parsePageParam } from '../domain/categoryPagination'
import { firstPageApplied } from '../state/categoriesSlice'
import {
  selectCanReadCategories,
  selectCanWriteCategories,
  selectCategoryPage,
  selectCategoryParentLabels,
} from '../state/categorySelectors'
import { CategoryFormDialog, type CategorySavedKind } from './CategoryFormDialog'
import { CATEGORY_GONE, categoryErrorMessage, SUCCESS_MESSAGES } from './categoryMessages'
import { CategoryPagination } from './CategoryPagination'
import { CATEGORIES_PATH, categoriesHref } from './categoriesRoute'
import { CategoryTable } from './CategoryTable'
import { DeleteCategoryDialog } from './DeleteCategoryDialog'

const BASE_PATH = CATEGORIES_PATH

/** Área "Categorias": lista paginada pelo endereço (contracts/ui-routes.md). */
export function CategoriesScreen() {
  const canRead = useAppSelector(selectCanReadCategories)
  if (!canRead) return <AccessDenied />
  return <CategoriesContent />
}

function NewCategoryButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className="button button-primary" onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      Nova categoria
    </button>
  )
}

function CategoriesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canWrite = useAppSelector(selectCanWriteCategories)
  const pageState = useAppSelector(selectCategoryPage)
  const parentLabels = useAppSelector(selectCategoryParentLabels)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<
    | { kind: 'create' }
    | { kind: 'edit'; category: Category }
    | { kind: 'delete'; category: Category }
    | null
  >(null)
  const [status, setStatus] = useState('')
  // A ação que abriu o diálogo vai sumir da lista: o foco segue para o título (FR-007a).
  const focusTitleOnClose = useRef(false)
  useEffect(() => {
    if (dialog || !focusTitleOnClose.current) return
    focusTitleOnClose.current = false
    titleRef.current?.focus()
  }, [dialog])

  const switching = useAppSelector(selectIsSwitchingTenant)
  const { page, normalized } = parsePageParam(searchParams.get('pagina'))
  // Após a troca de loja a lista recomeça na página 1 (FR-021): nada é consultado com a
  // página antiga do endereço. Durante a troca a página antiga fica inerte e não consulta.
  const pendingFirstPage = pageState.firstPageRequired
  const blocked = switching || (pendingFirstPage && page !== 1)

  useEffect(() => {
    if (switching) return
    if (normalized || (pendingFirstPage && page !== 1)) router.replace(BASE_PATH)
    else if (pendingFirstPage) dispatch(firstPageApplied())
  }, [switching, normalized, pendingFirstPage, page, router, dispatch])

  const reloadPage = useCallback(() => {
    void dispatch(loadCategoryPage({ page }))
  }, [dispatch, page])
  const reloadIndex = useCallback(() => {
    void dispatch(loadCategoryIndex())
  }, [dispatch])

  useEffect(() => {
    if (!blocked) reloadPage()
  }, [blocked, reloadPage])
  useEffect(() => {
    if (!switching) reloadIndex()
  }, [switching, reloadIndex])

  const navigate = (target: number) => router.push(categoriesHref(target), { scroll: false })

  const openCreate = () => {
    setStatus('')
    setDialog({ kind: 'create' })
  }
  const openEdit = (category: Category) => {
    setStatus('')
    setDialog({ kind: 'edit', category })
  }
  const openDelete = (category: Category) => {
    setStatus('')
    setDialog({ kind: 'delete', category })
  }
  const closeDialog = () => setDialog(null)
  const refresh = () => {
    reloadPage()
    reloadIndex()
  }
  const handleSaved = (kind: CategorySavedKind) => {
    setDialog(null)
    setStatus(SUCCESS_MESSAGES[kind])
    if (kind === 'created') {
      // Na página 1 o endereço não muda: recarrega aqui; nas demais, a navegação recarrega.
      if (page === 1) reloadPage()
      router.push(BASE_PATH, { scroll: false })
      reloadIndex()
    } else {
      refresh()
    }
  }
  const handleDeleted = () => {
    focusTitleOnClose.current = true
    setDialog(null)
    setStatus(SUCCESS_MESSAGES.deleted)
    // A página atual pode ter ficado vazia: volta para a anterior (FR-027).
    const target = pageAfterDelete(page, pageState.items.length - 1)
    if (target !== page) router.replace(categoriesHref(target))
    else reloadPage()
    reloadIndex()
  }
  const handleGone = () => {
    focusTitleOnClose.current = true
    setDialog(null)
    setStatus(CATEGORY_GONE)
    refresh()
  }

  const { status: loadStatus, items, error, number } = pageState
  const current = number === page
  const loading = loadStatus === 'loading' || loadStatus === 'idle' || !current

  const initialLoading = loading && items.length === 0 && !(loadStatus === 'failed' && current)
  let body: ReactNode
  if (loadStatus === 'failed' && current) {
    body = (
      <div className="categories-message">
        <p role="alert">{error ? categoryErrorMessage('list', error).text : ''}</p>
        <button type="button" className="button" onClick={refresh}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (loading && items.length === 0) {
    // Anunciado pela região de status da página.
    body = null
  } else if (!loading && items.length === 0 && page === 1) {
    body = (
      <div className="categories-message">
        <p>Nenhuma categoria cadastrada.</p>
        {canWrite && <NewCategoryButton onClick={openCreate} />}
      </div>
    )
  } else if (!loading && items.length === 0) {
    body = (
      <div className="categories-message">
        <p>Não há mais categorias.</p>
        <Link href={BASE_PATH}>Ir para a primeira página</Link>
      </div>
    )
  } else {
    body = (
      <div className="categories-list" aria-busy={loading || undefined}>
        <CategoryTable
          items={items}
          parentLabels={parentLabels}
          canWrite={canWrite}
          onEdit={openEdit}
          onDelete={openDelete}
        />
        <CategoryPagination
          page={page}
          itemCount={items.length}
          loading={loading}
          onNavigate={navigate}
        />
      </div>
    )
  }

  return (
    <section className="categories">
      <div className="page-heading page-heading-actions">
        <div>
          <p className="eyebrow">CATÁLOGO</p>
          <h1 ref={titleRef} tabIndex={-1}>
            Categorias
          </h1>
        </div>
        {canWrite && <NewCategoryButton onClick={openCreate} />}
      </div>
      {/* Região de status única da página: carregamento inicial e avisos de sucesso. */}
      <p
        className={status ? 'categories-status' : 'categories-message'}
        role="status"
        aria-live="polite"
      >
        {status || (initialLoading ? 'Carregando categorias…' : '')}
      </p>
      {body}
      {/* Só quem tem escrita abre os diálogos; um diálogo aberto continua visível se a
          recarga após um 403 retirar a escrita, com a mensagem e os dados (FR-017). */}
      {dialog?.kind === 'create' && (
        <CategoryFormDialog
          mode="create"
          onClose={closeDialog}
          onSaved={handleSaved}
          onRefresh={refresh}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'edit' && (
        <CategoryFormDialog
          mode="edit"
          category={dialog.category}
          onClose={closeDialog}
          onSaved={handleSaved}
          onRefresh={refresh}
          onGone={handleGone}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteCategoryDialog
          category={dialog.category}
          onClose={closeDialog}
          onDeleted={handleDeleted}
          onGone={handleGone}
          onRefresh={refresh}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}
