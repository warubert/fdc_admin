'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { selectCanReadMaterialStock } from '../../materialStock/state/materialStockSelectors'
import { materialStockHref } from '../../materialStock/ui/materialStockRoute'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadMaterial, loadMaterialUnits } from '../application/materialThunks'
import type { Conversion } from '../domain/conversion'
import {
  isMaterialId,
  materialStatusLabel,
  type Material,
  type MaterialStatus,
} from '../domain/material'
import { UNIT_LABELS, UNIT_SYMBOLS } from '../domain/unit'
import { formatUnitCost } from '../domain/unitCost'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { materialListApplied, materialNoticeShown } from '../state/materialsSlice'
import {
  selectCanManageMaterials,
  selectCanReadMaterials,
  selectCompatibleUnits,
  selectCurrentMaterial,
  selectMaterialListRequired,
  selectMaterialNotice,
  selectMaterialsBackHref,
} from '../state/materialSelectors'
import { EntityPhotoSection } from '../../media/ui/EntityPhotoSection'
import { EnableConversionDialog } from './EnableConversionDialog'
import { MaterialConversionsSection } from './MaterialConversionsSection'
import { MaterialFormDialog } from './MaterialFormDialog'
import {
  MATERIAL_GONE,
  MATERIAL_SUCCESS,
  materialErrorMessage,
  UNIT_COST_EMPTY,
} from './materialMessages'
import { MaterialUnitCostDialog } from './MaterialUnitCostDialog'
import { MATERIALS_PATH } from './materialsRoute'
import {
  MATERIAL_BADGE_CLASS,
  MATERIAL_DATA_LABEL_CLASS,
  MATERIAL_DATA_LIST_CLASS,
  MATERIAL_MESSAGE_CLASS,
  MATERIAL_STATUS_CLASS,
} from './materialsStyles'
import { MaterialStatusDialog } from './MaterialStatusDialog'
import { RemoveConversionDialog } from './RemoveConversionDialog'

/**
 * Saída para a lista após a troca de loja: o id aberto é da loja anterior e não é mais
 * consultado, mesmo antes de a navegação desmontar a página (research R7). Fica fora da
 * verificação de permissão: a nova loja pode não dar leitura de materiais.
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

/** Página própria do material (`/materiais/{id}`; contracts/ui-materials.md). */
export function MaterialDetailScreen() {
  const canRead = useAppSelector(selectCanReadMaterials)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <MaterialDetailContent leftRef={leftRef} />
}

type DialogState =
  | { kind: 'edit'; material: Material }
  | { kind: 'status'; material: Material }
  | { kind: 'unitCost'; material: Material }
  | { kind: 'enable' }
  | { kind: 'remove'; conversion: Conversion }
  | null

function MaterialDetailContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const params = useParams<{ materialId?: string | string[] }>()
  const materialId = typeof params.materialId === 'string' ? params.materialId : ''
  const validId = isMaterialId(materialId)
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageMaterials)
  const canReadStock = useAppSelector(selectCanReadMaterialStock)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectMaterialListRequired)
  const backHref = useAppSelector(selectMaterialsBackHref)
  const current = useAppSelector(selectCurrentMaterial)
  const compatible = useAppSelector(selectCompatibleUnits)
  const notice = useAppSelector((state) => selectMaterialNotice(state, materialId))
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  // "Material criado." aparece uma única vez: o aviso, gravado pela criação na lista antes da
  // navegação, é lido ao abrir a página e limpo em seguida.
  const [status, setStatus] = useState<string>(() => (notice ? MATERIAL_SUCCESS.created : ''))

  const blocked = !validId || switching || listRequired

  const reloadMaterial = useCallback(() => {
    void dispatch(loadMaterial({ id: materialId }))
  }, [dispatch, materialId])
  const reloadUnits = useCallback(() => {
    void dispatch(loadMaterialUnits())
  }, [dispatch])

  useEffect(() => {
    if (!blocked && !leftRef.current) reloadMaterial()
  }, [blocked, reloadMaterial, leftRef])
  useEffect(() => {
    if (!blocked && !leftRef.current) reloadUnits()
  }, [blocked, reloadUnits, leftRef])
  useEffect(() => {
    if (notice) dispatch(materialNoticeShown())
  }, [notice, dispatch])

  const closeDialog = () => setDialog(null)
  const openDialog = (next: DialogState) => {
    setStatus('')
    setDialog(next)
  }
  const handleDone = (text: string) => {
    setDialog(null)
    setStatus(text)
  }
  const handleStatusDone = (next: MaterialStatus) =>
    handleDone(next === 'inactive' ? MATERIAL_SUCCESS.inactivated : MATERIAL_SUCCESS.reactivated)
  // O material deixou de existir (404 após uma ação): a nova consulta mostra a indisponibilidade.
  const handleUnavailable = () => {
    setDialog(null)
    setStatus('')
    reloadMaterial()
  }

  const mine = current.id === materialId
  const details = mine ? current.details : null
  const failed = mine && current.status === 'failed'
  const gone = !validId || (failed && current.error?.kind === 'not_found')
  const unavailable = gone || (failed && current.error?.kind === 'forbidden')
  const loading = !unavailable && !failed && details === null

  // O material exibido deixou de existir: o foco vai ao título da página.
  const shownRef = useRef(false)
  const unavailableTitleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (details) shownRef.current = true
    else if (unavailable && shownRef.current) {
      shownRef.current = false
      unavailableTitleRef.current?.focus()
    }
  }, [details, unavailable])

  // Região de status única da página: carregamento e avisos de sucesso.
  const statusRegion = (
    <p
      className={status ? MATERIAL_STATUS_CLASS : MATERIAL_MESSAGE_CLASS}
      role="status"
      aria-live="polite"
    >
      {status || (loading ? 'Carregando material…' : '')}
    </p>
  )

  let body: ReactNode
  if (unavailable) {
    body = <MaterialUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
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
        <Link href={backHref} className={textLinkClass}>
          Voltar aos materiais
        </Link>
        <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className={eyebrowClass}>MATERIAL</p>
            <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
              {material.name}
            </h1>
            <dl className={MATERIAL_DATA_LIST_CLASS}>
              <dt className={MATERIAL_DATA_LABEL_CLASS}>Categoria</dt>
              <dd>{material.categoryName}</dd>
              <dt className={MATERIAL_DATA_LABEL_CLASS}>Unidade-base</dt>
              <dd>{UNIT_LABELS[material.baseUnit]}</dd>
              <dt className={MATERIAL_DATA_LABEL_CLASS}>Custo unitário</dt>
              <dd>
                {material.unitCost === null ? (
                  UNIT_COST_EMPTY
                ) : (
                  <>
                    {formatUnitCost(material.unitCost)} por {UNIT_SYMBOLS[material.baseUnit]}
                    {material.unitCostUpdatedAt && (
                      <span className="block text-xs text-ink-soft">
                        Atualizado em {formatOccurredAt(material.unitCostUpdatedAt)}
                      </span>
                    )}
                  </>
                )}
              </dd>
              <dt className={MATERIAL_DATA_LABEL_CLASS}>Estado</dt>
              <dd>
                <span className={MATERIAL_BADGE_CLASS}>{materialStatusLabel(material.status)}</span>
              </dd>
            </dl>
          </div>
          {(canManage || canReadStock) && (
            <div className="flex flex-wrap gap-2">
              {canReadStock && (
                <Link href={materialStockHref(material.id)} className={buttonClass()}>
                  Estoque
                </Link>
              )}
              {canManage && (
                <>
                  <button
                    type="button"
                    className={buttonClass()}
                    onClick={() => openDialog({ kind: 'edit', material })}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className={buttonClass()}
                    onClick={() => openDialog({ kind: 'unitCost', material })}
                  >
                    Editar custo
                  </button>
                  <button
                    type="button"
                    className={buttonClass({
                      variant: material.status === 'active' ? 'danger' : 'primary',
                    })}
                    onClick={() => openDialog({ kind: 'status', material })}
                  >
                    {material.status === 'active' ? 'Inativar' : 'Reativar'}
                  </button>
                </>
              )}
            </div>
          )}
        </header>
        {statusRegion}
        <EntityPhotoSection
          owner="material"
          id={material.id}
          name={material.name}
          photo={material.photo}
          canWrite={canManage}
          onStatus={setStatus}
          onRefresh={reloadMaterial}
          returnFocusFallback={() => titleRef.current}
        />
        <MaterialConversionsSection
          details={details}
          canManage={canManage}
          onEnable={() => openDialog({ kind: 'enable' })}
          onRemove={(conversion) => openDialog({ kind: 'remove', conversion })}
          onRetryUnits={reloadUnits}
        />
      </>
    )
  }

  return (
    <section>
      {body}
      {!details && statusRegion}
      {dialog?.kind === 'edit' && (
        <MaterialFormDialog
          mode="edit"
          material={dialog.material}
          onClose={closeDialog}
          onSaved={() => handleDone(MATERIAL_SUCCESS.updated)}
          onRefresh={reloadMaterial}
          onGone={handleUnavailable}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'status' && (
        <MaterialStatusDialog
          material={dialog.material}
          onClose={closeDialog}
          onDone={handleStatusDone}
          onUnavailable={handleUnavailable}
          onRefresh={reloadMaterial}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'unitCost' && (
        <MaterialUnitCostDialog
          material={dialog.material}
          onClose={closeDialog}
          onSaved={(unitCost) => {
            handleDone(
              unitCost === null ? MATERIAL_SUCCESS.unitCostCleared : MATERIAL_SUCCESS.unitCostSaved,
            )
            reloadMaterial()
          }}
          onUnavailable={handleUnavailable}
          onRefresh={reloadMaterial}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {details && dialog?.kind === 'enable' && (
        <EnableConversionDialog
          materialId={details.material.id}
          units={compatible}
          onClose={closeDialog}
          onDone={() => handleDone(MATERIAL_SUCCESS.enabled)}
          onUnavailable={handleUnavailable}
          onRefresh={reloadMaterial}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {details && dialog?.kind === 'remove' && (
        <RemoveConversionDialog
          materialId={details.material.id}
          conversion={dialog.conversion}
          onClose={closeDialog}
          onDone={() => handleDone(MATERIAL_SUCCESS.removed)}
          onUnavailable={handleUnavailable}
          onRefresh={reloadMaterial}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}

/** Id inválido, `404` ou `403`: mensagem neutra, sem revelar outra loja. */
function MaterialUnavailable({
  backHref,
  titleRef,
}: {
  backHref: string
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={eyebrowClass}>MATERIAL</p>
        <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
          Material
        </h1>
      </div>
      <p className="text-sm text-ink-soft">{MATERIAL_GONE}</p>
      <Link href={backHref} className={textLinkClass}>
        Voltar aos materiais
      </Link>
    </div>
  )
}
