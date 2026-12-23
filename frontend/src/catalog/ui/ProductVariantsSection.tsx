'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { selectCanSeeVariantCost } from '../../costing/state/costingSelectors'
import { VariantCostCell } from '../../costing/ui/VariantCostCell'
import { selectCanReadSpecifications } from '../../engineering/state/specificationSelectors'
import { VariantSpecificationCell } from '../../engineering/ui/VariantSpecificationCell'
import { loadVariantStock } from '../../inventory/application/stockThunks'
import { selectCanReadStock } from '../../inventory/state/stockSelectors'
import { VariantStockCell } from '../../inventory/ui/VariantStockCell'
import { selectCanReadProduction } from '../../production/state/productionSelectors'
import { VariantProductionCell } from '../../production/ui/VariantProductionCell'
import { buttonClass } from '../../shared/ui/styles'
import { loadVariantPrice } from '../../pricing/application/priceThunks'
import type { Amount } from '../../pricing/domain/price'
import { selectPriceEntries } from '../../pricing/state/priceSelectors'
import { PRICE_SUCCESS } from '../../pricing/ui/priceMessages'
import { PriceFormDialog } from '../../pricing/ui/PriceFormDialog'
import { VariantPriceCell } from '../../pricing/ui/VariantPriceCell'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadVariantPage } from '../application/variantThunks'
import { VARIANT_PAGE_SIZE } from '../domain/productPagination'
import type { Variant } from '../domain/variant'
import { selectVariantPage } from '../state/variantSelectors'
import { CATALOG_MESSAGE_CLASS, MESSAGE_LINK_CLASS, SECTION_TITLE_CLASS } from './catalogStyles'
import { ArchiveVariantDialog } from './ArchiveVariantDialog'
import { ListPagination } from './ListPagination'
import { VariantFormDialog, type VariantSaved } from './VariantFormDialog'
import { VARIANT_SUCCESS, variantErrorMessage } from './variantMessages'
import { VariantTable, type PriceAction } from './VariantTable'

export interface ProductVariantsSectionProps {
  productId: string
  canWrite: boolean
  /** Aviso de sucesso na região de status única da página. */
  onStatus: (text: string) => void
  /** O produto pode ter mudado (contagem de variantes ativas): recarregá-lo. */
  onProductChanged: () => void
  /** Muda a cada pedido externo de nova variante ("Adicionar variante" após a ativação recusada). */
  createRequest?: number
}

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; variant: Variant }
  | { kind: 'archive'; variant: Variant }
  | { kind: 'price'; variant: Variant; amount: Amount | null }
  | null

/** Variantes do produto aberto, paginadas (contracts/ui-routes.md → seção Variantes). */
export function ProductVariantsSection({
  productId,
  canWrite,
  onStatus,
  onProductChanged,
  createRequest = 0,
}: ProductVariantsSectionProps) {
  const dispatch = useAppDispatch()
  const variants = useAppSelector(selectVariantPage)
  const priceEntries = useAppSelector(selectPriceEntries)
  const canReadStock = useAppSelector(selectCanReadStock)
  const canReadSpecifications = useAppSelector(selectCanReadSpecifications)
  const canReadProduction = useAppSelector(selectCanReadProduction)
  const canSeeCost = useAppSelector(selectCanSeeVariantCost)
  // Página pedida é estado local; o slice guarda a página carregada (research R12).
  const [page, setPage] = useState(1)
  const [reloads, setReloads] = useState(0)
  const [dialog, setDialog] = useState<DialogState>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  // A ação que abriu o diálogo vai sumir da lista (variante arquivada): o foco segue para o
  // título da seção.
  const focusTitleOnClose = useRef(false)
  useEffect(() => {
    if (dialog || !focusTitleOnClose.current) return
    focusTitleOnClose.current = false
    titleRef.current?.focus()
  }, [dialog])
  // Pedido externo de criação: ajusta o estado durante o render, sem efeito.
  const [handledRequest, setHandledRequest] = useState(createRequest)
  if (createRequest !== handledRequest) {
    setHandledRequest(createRequest)
    setDialog({ kind: 'create' })
  }

  useEffect(() => {
    void dispatch(loadVariantPage({ productId, page }))
  }, [dispatch, productId, page, reloads])

  // Cada variante da página carregada tem o preço consultado em paralelo (research R7); uma falha
  // fica isolada na própria linha.
  const pageReady = variants.productId === productId && variants.status === 'ready'
  useEffect(() => {
    if (!pageReady) return
    for (const { id } of variants.items) void dispatch(loadVariantPrice({ variantId: id }))
  }, [dispatch, pageReady, variants.items])

  // Com permissão de leitura de estoque, o saldo de cada variante é consultado do mesmo modo.
  useEffect(() => {
    if (!pageReady || !canReadStock) return
    for (const { id } of variants.items) void dispatch(loadVariantStock({ variantId: id }))
  }, [dispatch, pageReady, canReadStock, variants.items])

  const reloadVariants = useCallback(() => setReloads((count) => count + 1), [])

  const refreshAll = () => {
    reloadVariants()
    onProductChanged()
  }

  const openDialog = (next: DialogState) => {
    onStatus('')
    setDialog(next)
  }

  const handleSaved = (saved: VariantSaved) => {
    setDialog(null)
    onStatus(VARIANT_SUCCESS[saved])
    if (saved === 'created') setPage(1)
    refreshAll()
  }

  // Variante ou produto sumiram (`404`): fecha o diálogo, avisa na página e recarrega. A ação de
  // origem pode ter sumido, então o foco segue para o título da seção.
  const handleUnavailable = (message: string) => {
    focusTitleOnClose.current = true
    setDialog(null)
    onStatus(message)
    refreshAll()
  }

  const handleArchived = () => {
    focusTitleOnClose.current = true
    setDialog(null)
    onStatus(VARIANT_SUCCESS.archived)
    refreshAll()
  }

  const handlePriceSaved = () => {
    setDialog(null)
    onStatus(PRICE_SUCCESS)
  }

  // Só variante ativa, com escrita e com a situação do preço conhecida (com ou sem preço).
  const priceAction = (variant: Variant): PriceAction | null => {
    const entry = priceEntries[variant.id]
    if (!canWrite || variant.status !== 'active') return null
    if (entry?.status === 'priced') {
      return {
        label: 'Alterar preço',
        onClick: () => openDialog({ kind: 'price', variant, amount: entry.amount }),
      }
    }
    if (entry?.status === 'missing') {
      return {
        label: 'Definir preço',
        onClick: () => openDialog({ kind: 'price', variant, amount: null }),
      }
    }
    return null
  }

  const mine = variants.productId === productId
  const loading = !mine || variants.status === 'loading' || variants.status === 'idle'
  const failed = mine && variants.status === 'failed' && variants.error

  let content: ReactNode
  if (failed) {
    content = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{variantErrorMessage('query', variants.error!).text}</p>
        <button type="button" className={buttonClass()} onClick={reloadVariants}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (loading && (!mine || variants.items.length === 0)) {
    content = <p className={CATALOG_MESSAGE_CLASS}>Carregando variantes…</p>
  } else if (variants.items.length === 0) {
    content =
      variants.page > 1 ? (
        <div className={CATALOG_MESSAGE_CLASS}>
          <p>Não há mais variantes.</p>
          <button type="button" className={MESSAGE_LINK_CLASS} onClick={() => setPage(1)}>
            Ir para a primeira página
          </button>
        </div>
      ) : (
        <p className={CATALOG_MESSAGE_CLASS}>Nenhuma variante cadastrada.</p>
      )
  } else {
    content = (
      <>
        <div className="mt-4">
          <VariantTable
            items={variants.items}
            canWrite={canWrite}
            renderPrice={(variant) => <VariantPriceCell variantId={variant.id} sku={variant.sku} />}
            renderStock={
              canReadStock
                ? (variant) => (
                    <VariantStockCell
                      productId={productId}
                      variantId={variant.id}
                      sku={variant.sku}
                    />
                  )
                : undefined
            }
            renderSpecification={
              canReadSpecifications
                ? (variant) => (
                    <VariantSpecificationCell
                      productId={productId}
                      variantId={variant.id}
                      sku={variant.sku}
                    />
                  )
                : undefined
            }
            renderCost={
              canSeeCost
                ? (variant) => (
                    <VariantCostCell
                      productId={productId}
                      variantId={variant.id}
                      sku={variant.sku}
                    />
                  )
                : undefined
            }
            renderProduction={
              canReadProduction
                ? (variant) => (
                    <VariantProductionCell
                      productId={productId}
                      variantId={variant.id}
                      sku={variant.sku}
                    />
                  )
                : undefined
            }
            priceAction={priceAction}
            onEdit={(variant) => openDialog({ kind: 'edit', variant })}
            onArchive={(variant) => openDialog({ kind: 'archive', variant })}
          />
        </div>
        <ListPagination
          label="Paginação das variantes"
          page={variants.page}
          itemCount={variants.items.length}
          pageSize={VARIANT_PAGE_SIZE}
          loading={loading}
          onNavigate={setPage}
        />
      </>
    )
  }

  return (
    <section className="mt-8" aria-labelledby="variantes-titulo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="variantes-titulo" ref={titleRef} tabIndex={-1} className={SECTION_TITLE_CLASS}>
          Variantes
        </h2>
        {canWrite && (
          <button
            type="button"
            className={buttonClass({ variant: 'primary' })}
            onClick={() => openDialog({ kind: 'create' })}
          >
            Nova variante
          </button>
        )}
      </div>
      {content}
      {dialog?.kind === 'archive' && (
        <ArchiveVariantDialog
          variant={dialog.variant}
          onClose={() => setDialog(null)}
          onArchived={handleArchived}
          onRefresh={refreshAll}
          onUnavailable={handleUnavailable}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'price' && (
        <PriceFormDialog
          variant={dialog.variant}
          amount={dialog.amount}
          onClose={() => setDialog(null)}
          onSaved={handlePriceSaved}
          onUnavailable={handleUnavailable}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <VariantFormDialog
          {...(dialog.kind === 'edit'
            ? { mode: 'edit' as const, variant: dialog.variant, onUnavailable: handleUnavailable }
            : { mode: 'create' as const })}
          productId={productId}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
          onRefresh={refreshAll}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}
