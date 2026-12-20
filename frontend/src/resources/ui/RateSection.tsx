'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadEffectiveRate, loadRateHistory, readUtcToday } from '../application/rateThunks'
import type { CivilDate, Rate, RateOwner } from '../domain/rate'
import {
  paginateRateRows,
  selectEffectiveRate,
  selectMinimumStart,
  selectRateHistory,
  selectRateOwner,
  selectRateRows,
} from '../state/rateSelectors'
import { selectCanManageRates, selectCanReadRates } from '../state/resourceSelectors'
import { CancelRateDialog } from './CancelRateDialog'
import { EffectiveRateSummary } from './EffectiveRateSummary'
import { LaborRateDialog } from './LaborRateDialog'
import { MachineRateDialog } from './MachineRateDialog'
import { RateHistoryTable } from './RateHistoryTable'
import {
  INACTIVE_OWNER_RATE,
  RATES_EMPTY,
  RATES_LOADING,
  RATES_TRUNCATED,
  RESOURCE_SUCCESS,
  resourceErrorMessage,
} from './resourceMessages'
import { RESOURCE_MESSAGE_CLASS, RESOURCE_SECTION_TITLE_CLASS } from './resourcesStyles'

export interface RateSectionProps {
  owner: RateOwner
  /** Recursos inativos não recebem taxas novas. */
  ownerActive: boolean
  /** Aviso de sucesso (ou `''` para limpar); a página o mostra em sua região `role="status"`. */
  onNotice: (text: string) => void
  /** O recurso ou a taxa não existe mais (`404` numa escrita): a página reconsulta o recurso. */
  onUnavailable?: () => void
}

const TITLES: Record<RateOwner['kind'], string> = {
  work_center: 'Taxa de mão de obra',
  machine: 'Taxa de máquina',
}

/** O diálogo de inclusão depende do tipo do dono: um valor (centro) ou três componentes. */
const ADD_DIALOGS: Record<RateOwner['kind'], typeof LaborRateDialog> = {
  work_center: LaborRateDialog,
  machine: MachineRateDialog,
}

function AddRateDialog(props: Parameters<typeof LaborRateDialog>[0]) {
  const Dialog = ADD_DIALOGS[props.owner.kind]
  return <Dialog {...props} />
}

/** Seção de taxas com vigência: só com `resources.read` e `inventory.costs.read`. */
export function RateSection(props: RateSectionProps) {
  const canRead = useAppSelector(selectCanReadRates)
  if (!canRead) return null
  return <RateSectionContent key={`${props.owner.kind}:${props.owner.id}`} {...props} />
}

type DialogState = { kind: 'add' } | { kind: 'cancel'; rate: Rate } | null

function RateSectionContent({
  owner: ownerProp,
  ownerActive,
  onNotice,
  onUnavailable,
}: RateSectionProps) {
  // O objeto do dono muda a cada renderização da página; a seção só depende do tipo e do id.
  const owner = useMemo<RateOwner>(
    () => ({ kind: ownerProp.kind, id: ownerProp.id }),
    [ownerProp.kind, ownerProp.id],
  )
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageRates)
  const stateOwner = useAppSelector(selectRateOwner)
  const mine = stateOwner?.kind === owner.kind && stateOwner.id === owner.id
  // O dia UTC da primeira consulta; `reload` (ação do usuário ou pós-escrita) o renova.
  const [firstToday] = useState<CivilDate>(() => dispatch(readUtcToday()))
  const [today, setToday] = useState<CivilDate>(firstToday)
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<DialogState>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  const load = useCallback(
    (date: CivilDate) => {
      void dispatch(loadRateHistory(owner))
      void dispatch(loadEffectiveRate({ owner, date }))
    },
    [dispatch, owner],
  )
  const reload = useCallback(() => {
    const date = dispatch(readUtcToday())
    setToday(date)
    load(date)
  }, [dispatch, load])

  useEffect(() => {
    load(firstToday)
  }, [load, firstToday])

  const history = useAppSelector(selectRateHistory)
  const effective = useAppSelector(selectEffectiveRate)
  const allRows = useAppSelector((state) => selectRateRows(state, today))
  const minimumStart = useAppSelector((state) => selectMinimumStart(state, today))
  const view = useMemo(() => paginateRateRows(allRows, page), [allRows, page])

  const historyLoad = mine ? history.load : 'loading'
  const historyLoading = historyLoad === 'idle' || historyLoad === 'loading'
  const showTable = mine && history.rates.length > 0

  const closeDialog = () => setDialog(null)
  const open = (next: DialogState) => {
    onNotice('')
    setDialog(next)
  }
  const handleUnavailable = () => {
    setDialog(null)
    onNotice('')
    onUnavailable?.()
  }
  const handleDone = (text: string) => {
    setDialog(null)
    onNotice(text)
    reload()
  }

  return (
    <section className="mt-10" aria-labelledby="taxas-titulo">
      <h2 id="taxas-titulo" ref={titleRef} tabIndex={-1} className={RESOURCE_SECTION_TITLE_CLASS}>
        {TITLES[owner.kind]}
      </h2>
      <EffectiveRateSummary
        value={mine ? effective.value : null}
        load={mine ? effective.load : 'loading'}
        error={mine ? effective.error : null}
        onRetry={reload}
      />
      {canManage && ownerActive && (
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
      {canManage && !ownerActive && (
        <p className={RESOURCE_MESSAGE_CLASS}>{INACTIVE_OWNER_RATE[owner.kind]}</p>
      )}
      {historyLoading && <p className={RESOURCE_MESSAGE_CLASS}>{RATES_LOADING}</p>}
      {mine && historyLoad === 'failed' && history.error && (
        <div className={RESOURCE_MESSAGE_CLASS}>
          <p role="alert">{resourceErrorMessage('resource_query', history.error).text}</p>
          <button type="button" className={buttonClass()} onClick={reload}>
            Tentar novamente
          </button>
        </div>
      )}
      {mine && historyLoad === 'ready' && history.rates.length === 0 && (
        <p className={RESOURCE_MESSAGE_CLASS}>{RATES_EMPTY}</p>
      )}
      {mine && history.truncated && <p className={RESOURCE_MESSAGE_CLASS}>{RATES_TRUNCATED}</p>}
      {showTable && (
        <RateHistoryTable
          ownerKind={owner.kind}
          rows={view.rows}
          page={view.page}
          pageCount={view.pageCount}
          canCancel={canManage}
          onCancel={(rate) => open({ kind: 'cancel', rate })}
          onNavigate={setPage}
        />
      )}
      {dialog?.kind === 'add' && (
        <AddRateDialog
          owner={owner}
          minimumStart={minimumStart}
          onClose={closeDialog}
          onAdded={() => handleDone(RESOURCE_SUCCESS.rateAdded)}
          onUnavailable={handleUnavailable}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'cancel' && (
        <CancelRateDialog
          owner={owner}
          rate={dialog.rate}
          onClose={closeDialog}
          onDone={() => handleDone(RESOURCE_SUCCESS.rateCancelled)}
          onUnavailable={handleUnavailable}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}
