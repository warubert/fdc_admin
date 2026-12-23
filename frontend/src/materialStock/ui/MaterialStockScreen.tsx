'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { loadMaterial } from '../../materials/application/materialThunks'
import { isMaterialId, materialStatusLabel } from '../../materials/domain/material'
import { UNIT_LABELS } from '../../materials/domain/unit'
import { materialListApplied } from '../../materials/state/materialsSlice'
import {
  selectCanReadMaterials,
  selectCurrentMaterial,
  selectMaterialListRequired,
  selectMaterialsBackHref,
} from '../../materials/state/materialSelectors'
import { materialErrorMessage } from '../../materials/ui/materialMessages'
import { MATERIALS_PATH } from '../../materials/ui/materialsRoute'
import {
  MATERIAL_BADGE_CLASS,
  MATERIAL_MESSAGE_CLASS,
  MATERIAL_STATUS_CLASS,
} from '../../materials/ui/materialsStyles'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { ItemValuationSection } from '../../valuation/ui/ItemValuationSection'
import {
  loadMaterialAvailability,
  loadMaterialBalance,
  loadMaterialMovements,
} from '../application/materialStockThunks'
import {
  selectCanAdjustMaterialStock,
  selectCanReadMaterialStock,
  selectMaterialAvailability,
  selectMaterialBalance,
  selectMaterialMovements,
} from '../state/materialStockSelectors'
import { MaterialAvailabilitySection } from './MaterialAvailabilitySection'
import { MaterialBalanceSummary } from './MaterialBalanceSummary'
import { MaterialMovementDialog } from './MaterialMovementDialog'
import { MaterialMovementsTable } from './MaterialMovementsTable'
import { INACTIVE_NOTICE, MATERIAL_UNAVAILABLE_TITLE, STOCK_SUCCESS } from './materialStockMessages'
import { materialHref } from './materialStockRoute'

/**
 * Saída para a lista após a troca de loja: o id aberto é da loja anterior e não é mais
 * consultado, mesmo antes de a navegação desmontar a página (research R7). Fica fora da
 * verificação de permissão: a nova loja pode não dar leitura de materiais nem de estoque.
 */
function useLeaveAfterTenantSwitch(): RefObject<boolean> {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectMaterialListRequired)
  const leftRef = useRef(false)
  useEffect(() => {
    if (switching || !listRequired) return
    leftRef.current = true
    router.replace(MATERIALS_PATH)
    dispatch(materialListApplied())
  }, [switching, listRequired, router, dispatch])
  return leftRef
}

/** Página de estoque do material (`/materiais/{id}/estoque`; contracts/ui-material-stock.md). */
export function MaterialStockScreen() {
  const canReadMaterials = useAppSelector(selectCanReadMaterials)
  const canReadStock = useAppSelector(selectCanReadMaterialStock)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canReadMaterials || !canReadStock) return <AccessDenied />
  return <MaterialStockContent leftRef={leftRef} />
}

function MaterialStockContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const params = useParams<{ materialId?: string | string[] }>()
  const materialId = typeof params.materialId === 'string' ? params.materialId : ''
  const validId = isMaterialId(materialId)
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectMaterialListRequired)
  const backHref = useAppSelector(selectMaterialsBackHref)
  const current = useAppSelector(selectCurrentMaterial)
  const balance = useAppSelector((state) => selectMaterialBalance(state, materialId))
  const movements = useAppSelector((state) => selectMaterialMovements(state, materialId))
  const availability = useAppSelector((state) => selectMaterialAvailability(state, materialId))
  const canAdjust = useAppSelector(selectCanAdjustMaterialStock)
  const [page, setPage] = useState(1)
  const [materialReloads, setMaterialReloads] = useState(0)
  const [balanceReloads, setBalanceReloads] = useState(0)
  const [historyReloads, setHistoryReloads] = useState(0)
  const [availabilityReloads, setAvailabilityReloads] = useState(0)
  const [valuationReloads, setValuationReloads] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [status, setStatus] = useState('')
  const registerRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  const blocked = !validId || switching || listRequired

  const reloadMaterial = useCallback(() => setMaterialReloads((count) => count + 1), [])
  const reloadBalance = useCallback(() => setBalanceReloads((count) => count + 1), [])
  const reloadHistory = useCallback(() => setHistoryReloads((count) => count + 1), [])
  const reloadAvailability = useCallback(() => setAvailabilityReloads((count) => count + 1), [])

  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadMaterial({ id: materialId }))
  }, [blocked, dispatch, materialId, materialReloads, leftRef])
  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadMaterialBalance({ materialId }))
  }, [blocked, dispatch, materialId, balanceReloads, leftRef])
  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadMaterialMovements({ materialId, page }))
  }, [blocked, dispatch, materialId, page, historyReloads, leftRef])

  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadMaterialAvailability({ materialId }))
  }, [blocked, dispatch, materialId, availabilityReloads, leftRef])

  // Sucesso: o saldo já veio do servidor; histórico (página 1) e disponibilidade são recarregados.
  const handleRecorded = () => {
    setDialogOpen(false)
    setStatus(STOCK_SUCCESS)
    setPage(1)
    reloadHistory()
    reloadAvailability()
    // O movimento muda valor e custo médio: a seção de valorização consulta de novo.
    setValuationReloads((count) => count + 1)
  }
  // Resultado incerto: confere saldo, histórico e disponibilidade sem fechar o diálogo.
  const handleUncertain = () => {
    setPage(1)
    reloadBalance()
    reloadHistory()
    reloadAvailability()
    setValuationReloads((count) => count + 1)
  }
  // O material deixou de existir ou o servidor recusou os dados: reconsulta o material.
  const handleUnavailable = (message: string) => {
    setDialogOpen(false)
    setStatus(message)
    reloadMaterial()
  }

  const mine = current.id === materialId
  const details = mine ? current.details : null
  const failed = mine && current.status === 'failed'
  const gone = !validId || (failed && current.error?.kind === 'not_found')
  const unavailable = gone || (failed && current.error?.kind === 'forbidden')
  const canRegister =
    canAdjust && details?.material.status === 'active' && balance.status === 'ready'
  const loading = !unavailable && !failed && details === null

  let body: ReactNode = null
  if (unavailable) {
    body = (
      <div className="flex flex-col gap-4">
        <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
          {MATERIAL_UNAVAILABLE_TITLE}
        </h1>
        <Link href={backHref} className={textLinkClass}>
          Voltar aos materiais
        </Link>
      </div>
    )
  } else if (failed && current.error) {
    body = (
      <div className={MATERIAL_MESSAGE_CLASS}>
        <p role="alert">{materialErrorMessage('material_query', current.error).text}</p>
        <button type="button" className={buttonClass()} onClick={reloadMaterial}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (details) {
    const { material } = details
    body = (
      <>
        <header className="flex flex-col gap-4 border-b border-line pb-6">
          <Link href={materialHref(material.id)} className={textLinkClass}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar ao material
          </Link>
          <div className="flex min-w-0 flex-col gap-2">
            <p className={eyebrowClass}>Estoque</p>
            <h1 ref={titleRef} tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
              {material.name}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="wrap-anywhere">{material.categoryName}</span>
              <span>Unidade-base: {UNIT_LABELS[material.baseUnit]}</span>
              <span className={MATERIAL_BADGE_CLASS}>{materialStatusLabel(material.status)}</span>
            </p>
          </div>
        </header>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <MaterialBalanceSummary balance={balance} onRetry={reloadBalance} />
          {canRegister && (
            <button
              ref={registerRef}
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => {
                setStatus('')
                setDialogOpen(true)
              }}
            >
              Registrar movimento
            </button>
          )}
          {canAdjust && material.status === 'inactive' && (
            <p className="text-sm text-ink-soft">{INACTIVE_NOTICE}</p>
          )}
        </div>
        <MaterialAvailabilitySection availability={availability} onRetry={reloadAvailability} />
        <MaterialMovementsTable
          movements={movements}
          onNavigate={setPage}
          onRetry={reloadHistory}
        />
        <ItemValuationSection
          itemKind="material"
          itemId={material.id}
          reloadToken={valuationReloads}
        />
        {dialogOpen && balance.data && (
          <MaterialMovementDialog
            material={material}
            conversions={details.conversions}
            balance={balance.data}
            onClose={() => setDialogOpen(false)}
            onRecorded={handleRecorded}
            onUncertain={handleUncertain}
            onUnavailable={handleUnavailable}
            onRefused={reloadMaterial}
            returnFocusFallback={() => registerRef.current}
          />
        )}
      </>
    )
  }

  // Região de status única da página: carregamento e avisos.
  const statusRegion = (
    <p
      className={status ? MATERIAL_STATUS_CLASS : MATERIAL_MESSAGE_CLASS}
      role="status"
      aria-live="polite"
    >
      {status || (loading ? 'Carregando…' : '')}
    </p>
  )

  return (
    <section>
      {body}
      {statusRegion}
    </section>
  )
}
