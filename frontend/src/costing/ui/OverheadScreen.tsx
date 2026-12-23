'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { parsePageParam } from '../../catalog/domain/listPagination'
import { CATALOG_STATUS_CLASS } from '../../catalog/ui/catalogStyles'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatDateText } from '../../shared/domain/dateText'
import { formatCost } from '../../shared/domain/decimalDisplay'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadEffectiveOverheadRate, loadOverheadRatePage } from '../application/overheadRateThunks'
import { COSTING_PAGE_SIZE } from '../domain/costingPagination'
import type { OverheadRate } from '../domain/overheadRate'
import { selectCanManageCosting, selectCanReadCosting } from '../state/costingSelectors'
import { CancelOverheadRateDialog } from './CancelOverheadRateDialog'
import { COSTS_OVERHEAD_PATH, COSTS_PATH } from './costingRoute'
import {
  COSTING_MESSAGE_CLASS,
  COSTING_NOTE_CLASS,
  COSTING_SECTION_TITLE_CLASS,
} from './costingStyles'
import {
  NO_OVERHEAD_RATE,
  OVERHEAD_ADDED,
  OVERHEAD_CANCELLED,
  OVERHEAD_EMPTY,
  OVERHEAD_LOADING,
  OVERHEAD_NOTE,
  OVERHEAD_TITLE,
  overheadErrorMessage,
} from './overheadMessages'
import { OverheadRateDialog } from './OverheadRateDialog'
import { OverheadRateTable } from './OverheadRateTable'

const overheadHref = (page: number) =>
  page > 1 ? `${COSTS_OVERHEAD_PATH}?pagina=${page}` : COSTS_OVERHEAD_PATH

type DialogState = { kind: 'add' } | { kind: 'cancel'; rate: OverheadRate } | null

/** Taxa de overhead (`/custos/overhead`; contracts/ui-costs.md). Sem `costing.read` nada é consultado. */
export function OverheadScreen() {
  const canRead = useAppSelector(selectCanReadCosting)
  if (!canRead) return <AccessDenied />
  return <OverheadContent />
}

function OverheadContent() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { page, normalized } = parsePageParam(searchParams.get('pagina'))
  const canManage = useAppSelector(selectCanManageCosting)
  const history = useAppSelector((state) => state.overheadRates.history)
  const effective = useAppSelector((state) => state.overheadRates.effective)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [status, setStatus] = useState('')
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (normalized) router.replace(COSTS_OVERHEAD_PATH)
  }, [normalized, router])

  // Consulta ao abrir, depois de uma escrita ou da troca de loja (estado `idle`) e ao mudar de página.
  const loadedPage = history.value?.page
  useEffect(() => {
    if (normalized) return
    if (history.status === 'idle' || (history.status === 'ready' && loadedPage !== page)) {
      void dispatch(loadOverheadRatePage({ page }))
    }
  }, [dispatch, normalized, page, history.status, loadedPage])
  useEffect(() => {
    if (effective.status === 'idle') void dispatch(loadEffectiveOverheadRate())
  }, [dispatch, effective.status])

  const reload = useCallback(() => {
    void dispatch(loadOverheadRatePage({ page }))
    void dispatch(loadEffectiveOverheadRate())
  }, [dispatch, page])

  const rows = history.value && history.value.page === page ? history.value : null
  const today = effective.value?.date ?? null
  const rate = effective.value?.rate ?? null
  const open = (next: DialogState) => {
    setStatus('')
    setDialog(next)
  }
  const done = (text: string) => {
    setDialog(null)
    setStatus(text)
  }

  const historyFailed = history.status === 'failed' && !rows
  const effectiveFailed = effective.status === 'failed' && !effective.value
  const loading = !effectiveFailed && !historyFailed && (!rows || today === null)

  return (
    <section>
      <header className="flex flex-col gap-4 border-b border-line pb-6">
        <Link href={COSTS_PATH} className={textLinkClass}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar a Custos
        </Link>
        <div>
          <p className={eyebrowClass}>CUSTOS</p>
          <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
            {OVERHEAD_TITLE}
          </h1>
        </div>
      </header>

      <section className="mt-6" aria-labelledby="overhead-vigente-titulo">
        <h2 id="overhead-vigente-titulo" className={COSTING_SECTION_TITLE_CLASS}>
          Taxa vigente
        </h2>
        {effectiveFailed && effective.error ? (
          <FailureMessage
            text={overheadErrorMessage('query', effective.error).text}
            onRetry={reload}
          />
        ) : effective.value ? (
          <p className="mt-3 text-lg font-bold">
            {rate
              ? `Taxa vigente hoje: R$ ${formatCost(rate.hourlyRate)} por hora de mão de obra direta (desde ${formatDateText(rate.effectiveFrom)})`
              : NO_OVERHEAD_RATE}
          </p>
        ) : null}
        <p className={`mt-2 ${COSTING_NOTE_CLASS}`}>{OVERHEAD_NOTE}</p>
        {canManage && (
          <div className="mt-4">
            <button
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => open({ kind: 'add' })}
            >
              Incluir taxa
            </button>
          </div>
        )}
      </section>

      {loading && (
        <p className={COSTING_MESSAGE_CLASS} aria-busy="true">
          {OVERHEAD_LOADING}
        </p>
      )}
      {historyFailed && history.error && (
        <FailureMessage text={overheadErrorMessage('query', history.error).text} onRetry={reload} />
      )}
      {rows && today !== null && rows.items.length === 0 && (
        <p className={COSTING_MESSAGE_CLASS}>{OVERHEAD_EMPTY}</p>
      )}
      {rows && today !== null && rows.items.length > 0 && (
        <>
          <OverheadRateTable
            rates={rows.items}
            hasNext={rows.hasNext}
            today={today}
            effectiveId={rate?.id ?? null}
            canManage={canManage}
            onCancel={(target) => open({ kind: 'cancel', rate: target })}
          />
          {(page > 1 || rows.hasNext) && (
            <ListPagination
              label="Paginação do histórico de taxas"
              page={page}
              itemCount={rows.items.length}
              pageSize={COSTING_PAGE_SIZE}
              loading={history.status === 'loading'}
              onNavigate={(next) => router.push(overheadHref(next))}
            />
          )}
        </>
      )}

      <p
        className={status ? CATALOG_STATUS_CLASS : COSTING_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status}
      </p>

      {dialog?.kind === 'add' && (
        <OverheadRateDialog
          onClose={() => setDialog(null)}
          onAdded={() => done(OVERHEAD_ADDED)}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'cancel' && (
        <CancelOverheadRateDialog
          rate={dialog.rate}
          onClose={() => setDialog(null)}
          onDone={() => done(OVERHEAD_CANCELLED)}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}

function FailureMessage({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div className={COSTING_MESSAGE_CLASS}>
      <p role="alert">{text}</p>
      <button type="button" className={buttonClass()} onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  )
}
