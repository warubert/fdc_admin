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
import type { MaterialStatus } from '../domain/material'
import {
  MATERIAL_PAGE_SIZE,
  parseMaterialStatusParam,
  parsePageParam,
} from '../domain/materialsPagination'
import { loadMaterialPage } from '../application/materialThunks'
import { materialListApplied, materialsFirstPageApplied } from '../state/materialsSlice'
import {
  selectCanManageMaterials,
  selectCanReadMaterials,
  selectMaterialListRequired,
  selectMaterialPage,
} from '../state/materialSelectors'
import { MaterialFormDialog } from './MaterialFormDialog'
import { materialErrorMessage } from './materialMessages'
import {
  MATERIAL_CATEGORIES_PATH,
  MATERIALS_PATH,
  materialHref,
  materialsHref,
} from './materialsRoute'
import { MATERIAL_LINK_CLASS, MATERIAL_MESSAGE_CLASS } from './materialsStyles'
import { MaterialStatusFilter } from './MaterialStatusFilter'
import { MaterialTable } from './MaterialTable'

/** Área "Materiais": lista paginada e filtrada pelo endereço (contracts/ui-materials.md). */
export function MaterialsScreen() {
  const canRead = useAppSelector(selectCanReadMaterials)
  if (!canRead) return <AccessDenied />
  return <MaterialsContent />
}

function NewMaterialButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className={buttonClass({ variant: 'primary' })} onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      Novo material
    </button>
  )
}

function MaterialsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageMaterials)
  const list = useAppSelector(selectMaterialPage)
  const listRequired = useAppSelector(selectMaterialListRequired)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [creating, setCreating] = useState(false)

  const pageParam = parsePageParam(searchParams.get('pagina'))
  const statusParam = parseMaterialStatusParam(searchParams.get('estado'))
  const page = pageParam.page
  const status = statusParam.status
  const normalized = pageParam.normalized || statusParam.normalized
  // Após a troca de loja a lista recomeça na página 1 sem filtro: nada é consultado com o
  // endereço antigo. Durante a troca a lista fica inerte.
  const pendingFirstPage = list.firstPageRequired
  const onFirstPage = page === 1 && status === null
  const beyondLimit = isBeyondOffsetLimit(page, MATERIAL_PAGE_SIZE)
  const blocked = switching || normalized || (pendingFirstPage && !onFirstPage) || beyondLimit

  // Quem está na lista já cumpriu o "voltar à lista" de uma troca de loja (inclusive a seleção
  // da loja no login); sem descartar o sinal aqui, a próxima página de material aberta voltaria
  // à lista.
  useEffect(() => {
    if (!switching && listRequired) dispatch(materialListApplied())
  }, [switching, listRequired, dispatch])

  useEffect(() => {
    if (switching) return
    if (normalized || (pendingFirstPage && !onFirstPage)) router.replace(MATERIALS_PATH)
    else if (pendingFirstPage) dispatch(materialsFirstPageApplied())
  }, [switching, normalized, pendingFirstPage, onFirstPage, router, dispatch])

  const reload = useCallback(() => {
    void dispatch(loadMaterialPage({ page, status }))
  }, [dispatch, page, status])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload])

  const navigate = (target: number) =>
    router.push(materialsHref({ page: target, status }), { scroll: false })
  const changeFilter = (next: MaterialStatus | null) =>
    router.push(materialsHref({ page: 1, status: next }), { scroll: false })
  // Criado: a página do material mostra "Material criado." (aviso guardado no slice).
  const handleSaved = (_kind: 'created' | 'updated', details: { material: { id: string } }) => {
    setCreating(false)
    router.push(materialHref(details.material.id))
  }

  const { status: loadStatus, items, error } = list
  const current = list.number === page && list.filter === status
  const loading = loadStatus === 'loading' || loadStatus === 'idle' || !current
  const failed = loadStatus === 'failed' && current
  const initialLoading = !beyondLimit && loading && items.length === 0 && !failed

  let body: ReactNode
  if (beyondLimit) {
    body = <EndOfList status={status} />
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
  } else if (items.length === 0 && page === 1 && status === null) {
    body = (
      <div className={MATERIAL_MESSAGE_CLASS}>
        <p>Nenhum material cadastrado.</p>
        {canManage && <NewMaterialButton onClick={() => setCreating(true)} />}
      </div>
    )
  } else if (items.length === 0 && page === 1) {
    body = (
      <div className={MATERIAL_MESSAGE_CLASS}>
        <p>Nenhum material neste estado.</p>
        <Link href={MATERIALS_PATH} className={MATERIAL_LINK_CLASS}>
          Ver todos
        </Link>
      </div>
    )
  } else if (items.length === 0) {
    body = <EndOfList status={status} />
  } else {
    body = (
      <div className="mt-5 aria-busy:opacity-60" aria-busy={loading || undefined}>
        <MaterialTable items={items} />
        <ListPagination
          label="Paginação dos materiais"
          page={page}
          itemCount={items.length}
          pageSize={MATERIAL_PAGE_SIZE}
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
          <p className={eyebrowClass}>MATERIAIS</p>
          <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
            Materiais
          </h1>
          <Link href={MATERIAL_CATEGORIES_PATH} className={`${textLinkClass} mt-2`}>
            Categorias de material
          </Link>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <MaterialStatusFilter value={status} onChange={changeFilter} disabled={switching} />
          {canManage && <NewMaterialButton onClick={() => setCreating(true)} />}
        </div>
      </header>
      {/* Região de status única da página: carregamento inicial. */}
      <p className={MATERIAL_MESSAGE_CLASS} role="status" aria-live="polite">
        {initialLoading ? 'Carregando materiais…' : ''}
      </p>
      {body}
      {creating && (
        <MaterialFormDialog
          mode="create"
          onClose={() => setCreating(false)}
          onSaved={handleSaved}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}

function EndOfList({ status }: { status: MaterialStatus | null }) {
  return (
    <div className={MATERIAL_MESSAGE_CLASS}>
      <p>Não há mais materiais.</p>
      <Link href={materialsHref({ page: 1, status })} className={MATERIAL_LINK_CLASS}>
        Ir para a primeira página
      </Link>
    </div>
  )
}
