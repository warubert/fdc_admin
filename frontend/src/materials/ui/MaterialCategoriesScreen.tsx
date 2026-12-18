'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { isBeyondOffsetLimit } from '../../catalog/domain/listPagination'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadMaterialCategoryPage } from '../application/materialCategoryThunks'
import type { MaterialCategory } from '../domain/materialCategory'
import {
  MATERIAL_CATEGORY_PAGE_SIZE,
  MATERIALS_PATH,
  parsePageParam,
} from '../domain/materialsPagination'
import { materialCategoriesFirstPageApplied } from '../state/materialCategoriesSlice'
import {
  selectCanManageMaterials,
  selectCanReadMaterials,
  selectMaterialCategoryPage,
} from '../state/materialSelectors'
import { DeleteMaterialCategoryDialog } from './DeleteMaterialCategoryDialog'
import {
  MaterialCategoryFormDialog,
  type MaterialCategorySavedKind,
} from './MaterialCategoryFormDialog'
import { MaterialCategoryTable } from './MaterialCategoryTable'
import { CATEGORY_GONE, CATEGORY_SUCCESS, materialErrorMessage } from './materialMessages'
import { MATERIAL_CATEGORIES_PATH, materialCategoriesHref } from './materialsRoute'
import {
  MATERIAL_LINK_CLASS,
  MATERIAL_MESSAGE_CLASS,
  MATERIAL_STATUS_CLASS,
} from './materialsStyles'

/** Área "Categorias de material": lista paginada pelo endereço (contracts/ui-materials.md). */
export function MaterialCategoriesScreen() {
  const canRead = useAppSelector(selectCanReadMaterials)
  if (!canRead) return <AccessDenied />
  return <MaterialCategoriesContent />
}

function NewCategoryButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className={buttonClass({ variant: 'primary' })} onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      Nova categoria
    </button>
  )
}

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; category: MaterialCategory }
  | { kind: 'delete'; category: MaterialCategory }
  | null

function MaterialCategoriesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageMaterials)
  const pageState = useAppSelector(selectMaterialCategoryPage)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [status, setStatus] = useState('')
  // A ação que abriu o diálogo pode sumir da lista: o foco segue para o título.
  const focusTitleOnClose = useRef(false)
  useEffect(() => {
    if (dialog || !focusTitleOnClose.current) return
    focusTitleOnClose.current = false
    titleRef.current?.focus()
  }, [dialog])

  const { page, normalized } = parsePageParam(searchParams.get('pagina'))
  // Após a troca de loja a lista recomeça na página 1: nada é consultado com a página antiga.
  const pendingFirstPage = pageState.firstPageRequired
  const beyondLimit = isBeyondOffsetLimit(page, MATERIAL_CATEGORY_PAGE_SIZE)
  const blocked = switching || (pendingFirstPage && page !== 1) || beyondLimit

  useEffect(() => {
    if (switching) return
    if (normalized || (pendingFirstPage && page !== 1)) router.replace(MATERIAL_CATEGORIES_PATH)
    else if (pendingFirstPage) dispatch(materialCategoriesFirstPageApplied())
  }, [switching, normalized, pendingFirstPage, page, router, dispatch])

  const reload = useCallback(() => {
    void dispatch(loadMaterialCategoryPage({ page }))
  }, [dispatch, page])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload])

  const navigate = (target: number) =>
    router.push(materialCategoriesHref(target), { scroll: false })

  const openDialog = (next: DialogState) => {
    setStatus('')
    setDialog(next)
  }
  const closeDialog = () => setDialog(null)
  const handleSaved = (kind: MaterialCategorySavedKind) => {
    setDialog(null)
    setStatus(kind === 'created' ? CATEGORY_SUCCESS.created : CATEGORY_SUCCESS.renamed)
    if (kind === 'created' && page !== 1) router.push(MATERIAL_CATEGORIES_PATH, { scroll: false })
    else reload()
  }
  const handleDeleted = () => {
    focusTitleOnClose.current = true
    setDialog(null)
    setStatus(CATEGORY_SUCCESS.deleted)
    // A página atual pode ter ficado vazia: volta para a anterior.
    if (pageState.items.length - 1 === 0 && page > 1) {
      router.replace(materialCategoriesHref(page - 1))
    } else reload()
  }
  const handleGone = () => {
    focusTitleOnClose.current = true
    setDialog(null)
    setStatus(CATEGORY_GONE)
    reload()
  }

  const { status: loadStatus, items, error, number } = pageState
  const current = number === page
  const loading = loadStatus === 'loading' || loadStatus === 'idle' || !current
  const failed = loadStatus === 'failed' && current
  const initialLoading = !beyondLimit && loading && items.length === 0 && !failed

  const endOfList = (
    <div className={MATERIAL_MESSAGE_CLASS}>
      <p>Não há mais categorias.</p>
      <Link href={MATERIAL_CATEGORIES_PATH} className={MATERIAL_LINK_CLASS}>
        Ir para a primeira página
      </Link>
    </div>
  )
  let body: ReactNode
  if (beyondLimit) {
    body = endOfList
  } else if (failed) {
    body = (
      <div className={MATERIAL_MESSAGE_CLASS}>
        <p role="alert">{error ? materialErrorMessage('query', error).text : ''}</p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (loading && items.length === 0) {
    // Anunciado pela região de status da página.
    body = null
  } else if (items.length === 0 && page === 1) {
    body = (
      <div className={MATERIAL_MESSAGE_CLASS}>
        <p>Nenhuma categoria de material cadastrada.</p>
        {canManage && <NewCategoryButton onClick={() => openDialog({ kind: 'create' })} />}
      </div>
    )
  } else if (items.length === 0) {
    body = endOfList
  } else {
    body = (
      <div className="mt-5 aria-busy:opacity-60" aria-busy={loading || undefined}>
        <MaterialCategoryTable
          items={items}
          canManage={canManage}
          onRename={(category) => openDialog({ kind: 'edit', category })}
          onDelete={(category) => openDialog({ kind: 'delete', category })}
        />
        <ListPagination
          label="Paginação das categorias de material"
          page={page}
          itemCount={items.length}
          pageSize={MATERIAL_CATEGORY_PAGE_SIZE}
          loading={loading}
          onNavigate={navigate}
        />
      </div>
    )
  }

  return (
    <section>
      <Link href={MATERIALS_PATH} className={textLinkClass}>
        Voltar aos materiais
      </Link>
      <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className={eyebrowClass}>MATERIAIS</p>
          <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
            Categorias de material
          </h1>
        </div>
        {canManage && <NewCategoryButton onClick={() => openDialog({ kind: 'create' })} />}
      </header>
      {/* Região de status única da página: carregamento inicial e avisos de sucesso. */}
      <p
        className={status ? MATERIAL_STATUS_CLASS : MATERIAL_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status || (initialLoading ? 'Carregando categorias…' : '')}
      </p>
      {body}
      {dialog?.kind === 'create' && (
        <MaterialCategoryFormDialog
          mode="create"
          onClose={closeDialog}
          onSaved={handleSaved}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'edit' && (
        <MaterialCategoryFormDialog
          mode="edit"
          category={dialog.category}
          onClose={closeDialog}
          onSaved={handleSaved}
          onRefresh={reload}
          onGone={handleGone}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteMaterialCategoryDialog
          category={dialog.category}
          onClose={closeDialog}
          onDeleted={handleDeleted}
          onGone={handleGone}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}
