'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { isProductId } from '../../catalog/domain/product'
import { selectProductsBackHref } from '../../catalog/state/productSelectors'
import { CATALOG_STATUS_CLASS } from '../../catalog/ui/catalogStyles'
import { productErrorMessage } from '../../catalog/ui/productMessages'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { selectCanReadMaterials } from '../../materials/state/materialSelectors'
import { selectCanReadResources } from '../../resources/state/resourceSelectors'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  loadMachineReferences,
  loadMaterialReferences,
  loadWorkCenterReferences,
} from '../application/referenceThunks'
import {
  approveVersion,
  deleteDraft,
  loadCurrentVersion,
  loadVersion,
  loadVersionPage,
  obsoleteVersion,
  replaceSpecificationContent,
} from '../application/specificationThunks'
import { canCreateVersion, isEditable, type SpecificationVersion } from '../domain/specification'
import {
  toContentRequest,
  withItemRemoved,
  withOperationRemoved,
} from '../domain/specificationContent'
import {
  referenceLabel,
  VERSION_ORIGIN_LABELS,
  VERSION_STATUS_LABELS,
} from '../domain/specificationFormat'
import { specificationNoticeShown } from '../state/specificationsSlice'
import {
  selectCanManageSpecifications,
  selectCanReadSpecifications,
  selectCurrentVersion,
  selectOpenVersion,
  selectReferenceLookup,
  selectSpecificationNotice,
  selectVersionList,
} from '../state/specificationSelectors'
import { CreateVersionDialog } from './CreateVersionDialog'
import {
  ENGINEERING_ACTIONS_CLASS,
  ENGINEERING_BADGE_CLASS,
  ENGINEERING_MESSAGE_CLASS,
  ENGINEERING_NOTE_CLASS,
  ENGINEERING_SECTION_TITLE_CLASS,
  ENGINEERING_WARNING_CLASS,
} from './engineeringStyles'
import { ItemDialog } from './ItemDialog'
import { NotesDialog } from './NotesDialog'
import { OperationDialog } from './OperationDialog'
import { SpecificationItemsTable } from './SpecificationItemsTable'
import { SpecificationOperationsTable } from './SpecificationOperationsTable'
import { engineeringErrorMessage, VERSION_UNAVAILABLE } from './specificationMessages'
import { specificationHref, versionHref } from './specificationRoute'
import { useLeaveAfterTenantSwitch } from './useLeaveAfterTenantSwitch'
import { useVariantContext } from './useVariantContext'
import { VersionActionDialog } from './VersionActionDialog'

type DialogState =
  | { kind: 'item'; index: number | null }
  | { kind: 'operation'; index: number | null }
  | { kind: 'removeItem'; index: number }
  | { kind: 'removeOperation'; index: number }
  | { kind: 'notes' }
  | { kind: 'approve' }
  | { kind: 'obsolete' }
  | { kind: 'delete' }
  | { kind: 'revision' }

/** Página de uma versão (`…/ficha-tecnica/{versaoId}`; contracts/ui-engineering.md). */
export function SpecificationVersionScreen() {
  const canRead = useAppSelector(selectCanReadSpecifications)
  // Fora da verificação de permissão: a nova loja pode não dar leitura e a página ainda precisa
  // voltar à lista de produtos.
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <VersionContent leftRef={leftRef} />
}

function VersionContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const context = useVariantContext(leftRef)
  const { productId, variantId, versionId, blocked, product, variant } = context
  const dispatch = useAppDispatch()
  const router = useRouter()
  const canManage = useAppSelector(selectCanManageSpecifications)
  const backHref = useAppSelector(selectProductsBackHref)
  const open = useAppSelector(selectOpenVersion)
  const current = useAppSelector(selectCurrentVersion)
  const list = useAppSelector(selectVersionList)
  const notice = useAppSelector(selectSpecificationNotice)
  const lookup = useAppSelector(selectReferenceLookup)
  const canReadMaterials = useAppSelector(selectCanReadMaterials)
  const canReadResources = useAppSelector(selectCanReadResources)
  const references = useAppSelector((state) => state.specificationReferences)
  const [versionReloads, setVersionReloads] = useState(0)
  const [status, setStatus] = useState('')
  // O diálogo pertence à versão aberta: outra versão (mesma página reutilizada) o descarta.
  const [dialogState, setDialogState] = useState<{ id: string; dialog: DialogState } | null>(null)
  const dialog = dialogState?.id === versionId ? dialogState.dialog : null
  const setDialog = (next: DialogState | null) =>
    setDialogState(next ? { id: versionId, dialog: next } : null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const itemsTitleId = useId()
  const operationsTitleId = useId()

  const validVersion = isProductId(versionId)
  const found = variant !== null
  const ready = found && validVersion && !blocked

  // Aviso entregue por quem criou a versão (rascunho criado): mostrado uma única vez. O texto é
  // ajustado durante a renderização e só a limpeza do aviso no store fica no efeito.
  const [handledNotice, setHandledNotice] = useState<typeof notice>(null)
  if (notice !== handledNotice) {
    setHandledNotice(notice)
    if (notice === 'created') setStatus('Rascunho criado.')
  }
  useEffect(() => {
    if (notice === 'created') dispatch(specificationNoticeShown())
  }, [notice, dispatch])

  useEffect(() => {
    if (!ready || leftRef.current) return
    void dispatch(loadVersion({ id: versionId }))
  }, [ready, dispatch, versionId, versionReloads, leftRef])

  // Página 1 das versões (rascunho aberto e origem) e a vigente; recarregam depois de escritas.
  const listStale = list.variantId === variantId && list.status === 'idle'
  const currentStale = current.variantId === variantId && current.status === 'idle'
  useEffect(() => {
    if (!ready || leftRef.current) return
    void dispatch(loadVersionPage({ variantId, page: 1 }))
  }, [ready, dispatch, variantId, listStale, leftRef])
  useEffect(() => {
    if (!ready || leftRef.current) return
    void dispatch(loadCurrentVersion({ variantId }))
  }, [ready, dispatch, variantId, currentStale, leftRef])

  // Índices de nomes: só com a permissão de leitura correspondente (research R7).
  useEffect(() => {
    if (!ready || leftRef.current) return
    if (canReadMaterials) void dispatch(loadMaterialReferences())
  }, [ready, canReadMaterials, dispatch, leftRef])
  useEffect(() => {
    if (!ready || leftRef.current || !canReadResources) return
    void dispatch(loadWorkCenterReferences())
    void dispatch(loadMachineReferences())
  }, [ready, canReadResources, dispatch, leftRef])

  const mine = open.id === versionId
  const version = mine && open.status !== 'idle' ? open.value : null
  const versionGone =
    validVersion &&
    ((mine && open.status === 'failed' && open.error?.kind === 'not_found') ||
      (version !== null && version.variantId !== variantId))
  const versionFailure =
    mine && open.status === 'failed' && open.error?.kind !== 'not_found' ? open.error : null
  const currentMine = current.variantId === variantId
  const currentId = currentMine ? (current.version?.id ?? null) : null

  const editable = version !== null && isEditable(version)
  const materialsReady = canReadMaterials && references.materials.load === 'ready'
  const resourcesReady =
    canReadResources &&
    references.workCenters.load === 'ready' &&
    references.machines.load === 'ready'
  const listMine = list.variantId === variantId
  const availability = variant ? canCreateVersion(variant.status, listMine ? list.items : []) : 'ok'
  const openDraft = listMine ? list.items.find((entry) => entry.status === 'draft') : undefined
  const isCurrent = version !== null && version.id === currentId

  const reloadVersion = () => {
    setDialog(null)
    setVersionReloads((count) => count + 1)
  }
  const saved = () => {
    setDialog(null)
    setStatus('Ficha salva.')
  }
  const focusTitle = () => titleRef.current

  let body: ReactNode = null
  if (context.gone || !validVersion || versionGone) {
    body = <Unavailable text={VERSION_UNAVAILABLE} backHref={backHref} titleRef={titleRef} />
  } else if (context.failure) {
    body = (
      <div className={ENGINEERING_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', context.failure).text}</p>
        <button type="button" className={buttonClass()} onClick={context.reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (versionFailure && !version) {
    body = (
      <div className={ENGINEERING_MESSAGE_CLASS}>
        <p role="alert">{engineeringErrorMessage('query', versionFailure).text}</p>
        <button
          type="button"
          className={buttonClass()}
          onClick={() => setVersionReloads((count) => count + 1)}
        >
          Tentar de novo
        </button>
      </div>
    )
  } else if (variant && product && version && version.variantId === variantId) {
    const sourceInList = list.items.find((item) => item.id === version.sourceVersionId)
    body = (
      <>
        <header className="flex flex-col gap-4 border-b border-line pb-6">
          <Link href={specificationHref(productId, variantId)} className={textLinkClass}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar à ficha técnica
          </Link>
          <div className="flex min-w-0 flex-col gap-2">
            <p className={eyebrowClass}>FICHA TÉCNICA · {variant.sku}</p>
            <h1 ref={titleRef} tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
              Versão {version.versionNumber}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className={ENGINEERING_BADGE_CLASS}>{statusBadge(version, currentId)}</span>
              <span>{VERSION_ORIGIN_LABELS[version.origin]}</span>
              {version.origin === 'revision' && version.sourceVersionId && (
                <Link
                  href={versionHref(productId, variantId, version.sourceVersionId)}
                  className={textLinkClass}
                >
                  {sourceInList
                    ? `Versão de origem: ${sourceInList.versionNumber}`
                    : 'Ver a versão de origem'}
                </Link>
              )}
            </p>
            {version.notes && <p className="text-sm wrap-anywhere">{version.notes}</p>}
            <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft">
              <Instant label="Criada em" iso={version.createdAt} />
              <Instant label="Aprovada em" iso={version.approvedAt} />
              <Instant label="Obsoleta em" iso={version.obsoletedAt} />
            </dl>
          </div>
        </header>

        {!editable && (
          <p className={`mt-4 ${ENGINEERING_NOTE_CLASS}`}>
            Versões aprovadas e obsoletas não mudam. Para alterar, crie uma revisão.
          </p>
        )}

        {canManage && (
          <div className="mt-4 flex flex-col gap-3">
            <div className={ENGINEERING_ACTIONS_CLASS}>
              {editable && (
                <>
                  <button
                    type="button"
                    className={buttonClass()}
                    onClick={() => setDialog({ kind: 'notes' })}
                  >
                    Editar observação
                  </button>
                  {availability !== 'archived' && (
                    <button
                      type="button"
                      className={buttonClass({ variant: 'primary' })}
                      onClick={() => setDialog({ kind: 'approve' })}
                    >
                      Aprovar
                    </button>
                  )}
                  <button
                    type="button"
                    className={buttonClass({ variant: 'danger' })}
                    onClick={() => setDialog({ kind: 'delete' })}
                  >
                    Excluir rascunho
                  </button>
                </>
              )}
              {version.status === 'approved' && isCurrent && (
                <button
                  type="button"
                  className={buttonClass({ variant: 'danger' })}
                  onClick={() => setDialog({ kind: 'obsolete' })}
                >
                  Tornar obsoleta
                </button>
              )}
              {!editable && availability === 'ok' && (
                <button
                  type="button"
                  className={buttonClass({ variant: 'primary' })}
                  onClick={() => setDialog({ kind: 'revision' })}
                >
                  Criar revisão
                </button>
              )}
            </div>
            {!editable && availability === 'archived' && (
              <p className={ENGINEERING_NOTE_CLASS}>Variante arquivada não recebe nova versão.</p>
            )}
            {editable && availability === 'archived' && (
              <p className={ENGINEERING_NOTE_CLASS}>Variante arquivada não recebe aprovação.</p>
            )}
            {!editable && availability === 'draft_open' && (
              <p className={`flex flex-wrap items-center gap-x-3 ${ENGINEERING_NOTE_CLASS}`}>
                <span>Já existe um rascunho aberto.</span>
                {openDraft && (
                  <Link
                    href={versionHref(productId, variantId, openDraft.id)}
                    className={textLinkClass}
                  >
                    Abrir o rascunho (versão {openDraft.versionNumber})
                  </Link>
                )}
              </p>
            )}
          </div>
        )}

        <ReferenceWarnings
          truncated={{
            materials: references.materials.truncated,
            workCenters: references.workCenters.truncated,
            machines: references.machines.truncated,
          }}
        />

        <section className="mt-8" aria-labelledby={itemsTitleId}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id={itemsTitleId} className={ENGINEERING_SECTION_TITLE_CLASS}>
              Itens
            </h2>
            {canManage && editable && (
              <button
                type="button"
                className={buttonClass()}
                disabled={!materialsReady}
                onClick={() => setDialog({ kind: 'item', index: null })}
              >
                Adicionar item
              </button>
            )}
          </div>
          {canManage && editable && !canReadMaterials && (
            <p className={`mt-2 ${ENGINEERING_NOTE_CLASS}`}>
              Para adicionar ou editar itens é preciso ter acesso à leitura de materiais.
            </p>
          )}
          {version.items.length === 0 ? (
            <p className={ENGINEERING_MESSAGE_CLASS}>Nenhum item.</p>
          ) : (
            <div className="mt-4">
              <SpecificationItemsTable
                items={version.items}
                materials={lookup.materials}
                onEdit={
                  canManage && editable && materialsReady
                    ? (index) => setDialog({ kind: 'item', index })
                    : undefined
                }
                onRemove={
                  canManage && editable
                    ? (index) => setDialog({ kind: 'removeItem', index })
                    : undefined
                }
              />
            </div>
          )}
        </section>

        <section className="mt-8" aria-labelledby={operationsTitleId}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id={operationsTitleId} className={ENGINEERING_SECTION_TITLE_CLASS}>
              Operações
            </h2>
            {canManage && editable && (
              <button
                type="button"
                className={buttonClass()}
                disabled={!resourcesReady}
                onClick={() => setDialog({ kind: 'operation', index: null })}
              >
                Adicionar operação
              </button>
            )}
          </div>
          {canManage && editable && !canReadResources && (
            <p className={`mt-2 ${ENGINEERING_NOTE_CLASS}`}>
              Para adicionar ou editar operações é preciso ter acesso à leitura de recursos.
            </p>
          )}
          {version.operations.length === 0 ? (
            <p className={ENGINEERING_MESSAGE_CLASS}>Nenhuma operação.</p>
          ) : (
            <div className="mt-4">
              <SpecificationOperationsTable
                operations={version.operations}
                workCenters={lookup.workCenters}
                machines={lookup.machines}
                onEdit={
                  canManage && editable && resourcesReady
                    ? (index) => setDialog({ kind: 'operation', index })
                    : undefined
                }
                onRemove={
                  canManage && editable
                    ? (index) => setDialog({ kind: 'removeOperation', index })
                    : undefined
                }
              />
            </div>
          )}
        </section>

        {dialog?.kind === 'item' && (
          <ItemDialog
            version={version}
            index={dialog.index}
            onClose={() => setDialog(null)}
            onSaved={saved}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'operation' && (
          <OperationDialog
            version={version}
            index={dialog.index}
            onClose={() => setDialog(null)}
            onSaved={saved}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'notes' && (
          <NotesDialog
            version={version}
            onClose={() => setDialog(null)}
            onSaved={saved}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'removeItem' && version.items[dialog.index] && (
          <VersionActionDialog<SpecificationVersion>
            title={`Remover ${referenceLabel(lookup.materials.get(version.items[dialog.index].materialId), version.items[dialog.index].materialId)} da ficha?`}
            description="O item sai da ficha e o conteúdo é salvo na hora."
            confirmLabel="Remover"
            tone="danger"
            operation="save"
            perform={() =>
              dispatch(
                replaceSpecificationContent({
                  id: version.id,
                  request: withItemRemoved(toContentRequest(version), dialog.index),
                }),
              )
            }
            onDone={saved}
            onClose={() => setDialog(null)}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'removeOperation' && version.operations[dialog.index] && (
          <VersionActionDialog<SpecificationVersion>
            title={`Remover a operação ${version.operations[dialog.index].name} da ficha?`}
            description="A operação sai da ficha e o conteúdo é salvo na hora."
            confirmLabel="Remover"
            tone="danger"
            operation="save"
            perform={() =>
              dispatch(
                replaceSpecificationContent({
                  id: version.id,
                  request: withOperationRemoved(toContentRequest(version), dialog.index),
                }),
              )
            }
            onDone={saved}
            onClose={() => setDialog(null)}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'approve' && (
          <VersionActionDialog<SpecificationVersion>
            title="Aprovar versão"
            description={
              <>
                Aprovar a versão {version.versionNumber}? Ela passará a ser a vigente e a versão
                vigente atual ficará obsoleta.
                <span className="mt-2 block">
                  Número de edição do conteúdo salvo: {version.revision}
                </span>
              </>
            }
            confirmLabel="Aprovar"
            operation="approve"
            perform={() => dispatch(approveVersion({ id: version.id, revision: version.revision }))}
            onDone={() => {
              setDialog(null)
              setStatus('Versão aprovada.')
            }}
            onClose={() => setDialog(null)}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'obsolete' && (
          <VersionActionDialog<SpecificationVersion>
            title="Tornar obsoleta"
            description="A variante ficará sem ficha técnica vigente e continuará podendo ser vendida."
            confirmLabel="Tornar obsoleta"
            tone="danger"
            operation="obsolete"
            perform={() => dispatch(obsoleteVersion({ id: version.id }))}
            onDone={() => {
              setDialog(null)
              setStatus('Versão tornada obsoleta.')
            }}
            onClose={() => setDialog(null)}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'delete' && (
          <VersionActionDialog<undefined>
            title="Excluir rascunho"
            description={`Excluir o rascunho da versão ${version.versionNumber}? Esta ação não pode ser desfeita.`}
            confirmLabel="Excluir rascunho"
            tone="danger"
            operation="delete"
            perform={() => dispatch(deleteDraft({ id: version.id }))}
            onDone={() => router.push(specificationHref(productId, variantId))}
            onClose={() => setDialog(null)}
            onReload={reloadVersion}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog?.kind === 'revision' && (
          <CreateVersionDialog
            variantId={variantId}
            sourceVersionId={version.id}
            title="Criar revisão"
            description={`Cria um rascunho a partir da versão ${version.versionNumber}.`}
            onClose={() => setDialog(null)}
            onCreated={(newId) => router.push(versionHref(productId, variantId, newId))}
            onRefresh={() => undefined}
            returnFocusFallback={focusTitle}
          />
        )}
      </>
    )
  }

  const waiting = body === null
  return (
    <section>
      {body}
      <p
        className={status ? CATALOG_STATUS_CLASS : ENGINEERING_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status || (waiting ? 'Carregando…' : '')}
      </p>
    </section>
  )
}

function statusBadge(version: SpecificationVersion, currentId: string | null): string {
  if (version.status === 'approved' && version.id === currentId) return 'Aprovada — vigente'
  return VERSION_STATUS_LABELS[version.status]
}

function Instant({ label, iso }: { label: string; iso: string | null }) {
  if (!iso) return null
  return (
    <div className="flex gap-1.5">
      <dt className="font-bold">{label}</dt>
      <dd className="m-0">{formatOccurredAt(iso)}</dd>
    </div>
  )
}

function ReferenceWarnings({
  truncated,
}: {
  truncated: { materials: boolean; workCenters: boolean; machines: boolean }
}) {
  const messages = [
    truncated.materials && 'Nem todos os materiais foram carregados.',
    truncated.workCenters && 'Nem todos os centros de trabalho foram carregados.',
    truncated.machines && 'Nem todas as máquinas foram carregadas.',
  ].filter((text): text is string => typeof text === 'string')
  if (messages.length === 0) return null
  return (
    <div className="mt-4 flex flex-col gap-2">
      {messages.map((text) => (
        <p key={text} className={ENGINEERING_WARNING_CLASS}>
          {text}
        </p>
      ))}
    </div>
  )
}

function Unavailable({
  text,
  backHref,
  titleRef,
}: {
  text: string
  backHref: string
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  return (
    <div className="flex flex-col gap-4">
      <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
        {text}
      </h1>
      <Link href={backHref} className={textLinkClass}>
        Voltar aos produtos
      </Link>
    </div>
  )
}
