'use client'

import { useEffect, useId, useRef, useState } from 'react'
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  SECTION_TITLE_CLASS,
} from '../../catalog/ui/catalogStyles'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { buttonClass } from '../../shared/ui/styles'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import { STOCK_FAILED_CLASS, STOCK_RETRY_BUTTON_CLASS } from '../../inventory/ui/stockStyles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  loadItemValuation,
  loadValuationEntries,
  refreshItemValuation,
} from '../application/valuationThunks'
import {
  canOpeningValue,
  canRevalue,
  type ItemValuation,
  type ValuationEntry,
  type ValuationItemKind,
} from '../domain/valuation'
import { formatAverageCost, formatItemQuantity, NO_COST, NO_VALUE } from '../domain/valuationFormat'
import {
  selectCanReadItemValuation,
  selectCanWriteItemValuation,
  selectItemEntries,
  selectItemValuation,
} from '../state/valuationSelectors'
import { OpeningValuationDialog } from './OpeningValuationDialog'
import { RevaluationDialog } from './RevaluationDialog'
import { ValuationEntriesTable } from './ValuationEntriesTable'
import {
  OPENING_SUCCESS,
  RETRY,
  revaluationSuccess,
  SECTION_TITLE,
  SUMMARY_FAILED,
  SUMMARY_LOADING,
} from './valuationMessages'

export interface ItemValuationSectionProps {
  itemKind: ValuationItemKind
  itemId: string
  /**
   * Muda quando a página registrou um movimento (ou ficou em dúvida sobre ele): a valorização e o
   * histórico são consultados de novo, a partir da primeira página (research R12).
   */
  reloadToken?: number
}

/**
 * Seção "Valorização" das páginas de estoque (variante e material): resumo e histórico valorizado.
 * Sem `inventory.stock.read` + `inventory.costs.read` nada é exibido nem consultado.
 */
export function ItemValuationSection(props: ItemValuationSectionProps) {
  const canRead = useAppSelector(selectCanReadItemValuation)
  if (!canRead) return null
  return <ValuationContent {...props} />
}

function ValuationContent({ itemKind, itemId, reloadToken = 0 }: ItemValuationSectionProps) {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const item = useAppSelector((state) => selectItemValuation(state, itemKind, itemId))
  const entries = useAppSelector((state) => selectItemEntries(state, itemKind, itemId))
  const canWrite = useAppSelector(selectCanWriteItemValuation)
  const [dialog, setDialog] = useState<{
    type: 'opening' | 'revaluation'
    item: ItemValuation
  } | null>(null)
  const [status, setStatus] = useState('')
  const openingRef = useRef<HTMLButtonElement>(null)
  const revalueRef = useRef<HTMLButtonElement>(null)
  const [page, setPage] = useState(1)
  const [seenToken, setSeenToken] = useState(reloadToken)
  const [itemReloads, setItemReloads] = useState(0)
  const [entryReloads, setEntryReloads] = useState(0)
  const titleId = useId()
  const historyId = useId()

  // Um movimento novo reinicia o histórico na primeira página (ajuste durante a renderização).
  if (seenToken !== reloadToken) {
    setSeenToken(reloadToken)
    setPage(1)
  }

  useEffect(() => {
    if (!switching) void dispatch(loadItemValuation({ kind: itemKind, itemId }))
  }, [dispatch, switching, itemKind, itemId, reloadToken, itemReloads])
  useEffect(() => {
    if (!switching) void dispatch(loadValuationEntries({ kind: itemKind, itemId, page }))
  }, [dispatch, switching, itemKind, itemId, page, reloadToken, entryReloads])

  const value = item.value
  const done = (message: string) => {
    setDialog(null)
    setStatus(message)
    setPage(1)
    void dispatch(refreshItemValuation({ kind: itemKind, itemId }))
  }
  const handleDone = (entry: ValuationEntry) =>
    done(
      dialog?.type === 'revaluation'
        ? entry.valueDelta === null
          ? 'Reavaliação registrada.'
          : revaluationSuccess(formatMoney(entry.valueDelta))
        : OPENING_SUCCESS,
    )
  // Resultado incerto: confere a valorização, sem fechar o diálogo.
  const handleUncertain = () => void dispatch(refreshItemValuation({ kind: itemKind, itemId }))
  let summary
  if (value) {
    summary = (
      <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-3">
        <SummaryField label="Quantidade">
          {formatItemQuantity(itemKind, value.quantity, value.unit)}
        </SummaryField>
        <SummaryField label="Valor em estoque">
          {value.stockValue === null ? NO_COST : formatMoney(value.stockValue)}
        </SummaryField>
        <SummaryField label="Custo médio">
          {value.averageUnitCost === null
            ? NO_VALUE
            : formatAverageCost(itemKind, value.averageUnitCost, value.unit)}
        </SummaryField>
      </dl>
    )
  } else if (item.status === 'failed') {
    summary = (
      <p className={`${STOCK_FAILED_CLASS} mt-4`}>
        <span role="alert">{SUMMARY_FAILED}</span>
        <button
          type="button"
          className={STOCK_RETRY_BUTTON_CLASS}
          onClick={() => setItemReloads((count) => count + 1)}
        >
          {RETRY}
        </button>
      </p>
    )
  } else {
    summary = (
      <p className={CATALOG_MESSAGE_CLASS} role="status" aria-busy="true">
        {SUMMARY_LOADING}
      </p>
    )
  }

  return (
    <section className="mt-8" aria-labelledby={titleId}>
      <h2 id={titleId} className={SECTION_TITLE_CLASS}>
        {SECTION_TITLE}
      </h2>
      {summary}
      {canWrite && value && (canOpeningValue(value) || canRevalue(value)) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {canOpeningValue(value) && (
            <button
              ref={openingRef}
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => {
                setStatus('')
                setDialog({ type: 'opening', item: value })
              }}
            >
              Valorizar saldo
            </button>
          )}
          {canRevalue(value) && (
            <button
              ref={revalueRef}
              type="button"
              className={buttonClass()}
              onClick={() => {
                setStatus('')
                setDialog({ type: 'revaluation', item: value })
              }}
            >
              Reavaliar
            </button>
          )}
        </div>
      )}
      <p
        className={status ? CATALOG_STATUS_CLASS : CATALOG_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status}
      </p>
      <ValuationEntriesTable
        itemKind={itemKind}
        unit={value?.unit}
        entries={entries}
        page={page}
        onNavigate={setPage}
        onRetry={() => setEntryReloads((count) => count + 1)}
        titleId={historyId}
      />
      {dialog?.type === 'opening' && (
        <OpeningValuationDialog
          itemKind={itemKind}
          itemId={itemId}
          baseUnit={dialog.item.unit}
          quantity={dialog.item.quantity}
          onClose={() => setDialog(null)}
          onDone={handleDone}
          onUncertain={handleUncertain}
          returnFocusFallback={() => openingRef.current ?? revalueRef.current}
        />
      )}
      {dialog?.type === 'revaluation' && dialog.item.stockValue !== null && (
        <RevaluationDialog
          itemKind={itemKind}
          itemId={itemId}
          currentValue={dialog.item.stockValue}
          onClose={() => setDialog(null)}
          onDone={handleDone}
          onUncertain={handleUncertain}
          returnFocusFallback={() => revalueRef.current ?? openingRef.current}
        />
      )}
    </section>
  )
}

function SummaryField({ label, children }: { label: string; children: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="font-display text-xl font-bold">{children}</dd>
    </div>
  )
}
