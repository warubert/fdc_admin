'use client'

import { useParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ConfirmActionDialog } from '../../content/ui/ConfirmActionDialog'
import {
  BLOCK_CLASS,
  CATALOG_STATUS_CLASS,
  NOTICE_CLASS,
  SECTION_TITLE_CLASS,
} from '../../content/ui/contentStyles'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatStoreUnix } from '../../shared/domain/storeTime'
import { errorText } from '../../shared/ui/errorText'
import { ReadFields } from '../../shared/ui/ReadFields'
import { LoadFailure, Loading, Missing, ScreenHeader } from '../../shared/ui/ScreenStates'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useAction } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { archiveCoupon, loadCoupon, saveCoupon } from '../application/couponThunks'
import {
  couponDraftFrom,
  toCouponInput,
  type Coupon,
  type CouponDraft,
  type CouponError,
} from '../domain/coupon'
import { formatDiscount, formatUses, situationLabel } from '../domain/couponLabels'
import {
  selectCanManageCoupons,
  selectCanReadCoupons,
  selectCoupon,
} from '../state/promotionsSelectors'
import { CouponForm } from './CouponForm'
import { COUPONS_EYEBROW, SAVE_NOT_FOUND, storeZoneNote, USES_HINT } from './couponMessages'
import { COUPONS_PATH } from './couponRoute'
import { useNow } from './useNow'
import { useStoreTimeZone } from './useStoreTimeZone'

export function CouponDetailScreen() {
  const canRead = useAppSelector(selectCanReadCoupons)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  const params = useParams<{ cupomId?: string }>()
  const id = params.cupomId ?? ''
  if (!canRead) return <AccessDenied />
  return <Content key={`${contextVersion}:${id}`} id={id} />
}

function Content({ id }: { id: string }) {
  const dispatch = useAppDispatch()
  const zone = useStoreTimeZone()
  const load = useCallback(() => dispatch(loadCoupon({ id })), [dispatch, id])
  const { loading, error, waiting, reload } = useLoad<CouponError>(load)
  const coupon = useAppSelector((state) => selectCoupon(state, id))

  return (
    <section>
      <ScreenHeader title={coupon?.code ?? 'Cupom'} eyebrow={COUPONS_EYEBROW} />
      {!error && (loading || zone.loading) && <Loading />}
      {error?.kind === 'not_found' && (
        <Missing
          message="Cupom não encontrado."
          href={COUPONS_PATH}
          linkText="Voltar para os cupons"
        />
      )}
      {error && error.kind !== 'not_found' && (
        <LoadFailure
          message={errorText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !zone.loading && !error && coupon && <Detail coupon={coupon} zone={zone} />}
    </section>
  )
}

function Detail({ coupon, zone }: { coupon: Coupon; zone: ReturnType<typeof useStoreTimeZone> }) {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageCoupons)
  const now = useNow()
  const save = useAction<CouponError>()
  const archive = useAction<CouponError>()
  const [archiving, setArchiving] = useState(false)
  const [archivedHere, setArchivedHere] = useState(false)
  const [sentCode, setSentCode] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const noticeRef = useRef<HTMLParagraphElement>(null)
  const { id } = coupon
  const { timeZone } = zone
  const archived = coupon.status === 'archived'
  const editable = canManage && !archived

  // O botão que abriu o diálogo sumiu: o foco vai ao aviso que explica a tela.
  useEffect(() => {
    if (archivedHere) noticeRef.current?.focus()
  }, [archivedHere])

  async function handleSave(draft: CouponDraft) {
    const input = toCouponInput(draft, timeZone, coupon)
    setSentCode(input.code)
    setSaved(false)
    const result = await save.run<Coupon>(() => dispatch(saveCoupon({ id, input })))
    setSaved(result.ok)
    return result.ok ? couponDraftFrom(result.value, timeZone) : null
  }

  async function handleArchive() {
    const result = await archive.run<Coupon>(() => dispatch(archiveCoupon({ id })))
    if (!result.ok) return result.error && errorText(result.error)
    setArchiving(false)
    setArchivedHere(true)
    return null
  }

  const handleDirty = useCallback((dirty: boolean) => {
    if (dirty) setSaved(false)
  }, [])

  const gone = save.error?.kind === 'not_found'
  const taken = save.error?.kind === 'conflict'
  const date = (seconds: number | null) =>
    seconds === null ? null : formatStoreUnix(seconds, timeZone)

  return (
    <>
      <div className={BLOCK_CLASS}>
        {archived && (
          <p ref={noticeRef} tabIndex={-1} className={NOTICE_CLASS}>
            Cupom arquivado: só para leitura.
          </p>
        )}
        {gone && (
          <p className={formErrorClass} role="alert">
            {SAVE_NOT_FOUND}
          </p>
        )}
        <ReadFields
          fields={[
            ['Situação', situationLabel(coupon, now)],
            ['Usos', formatUses(coupon)],
            ...(editable
              ? []
              : ([
                  ['Desconto', formatDiscount(coupon)],
                  ['Início', date(coupon.startsAt)],
                  ['Fim', date(coupon.expiresAt)],
                  ['Limite por cliente', coupon.perCustomerLimit?.toString() ?? null],
                ] as const)),
          ]}
        />
        <p className={fieldHintClass}>{USES_HINT}</p>
        {!editable && zone.note && <p className={fieldHintClass}>{zone.note}</p>}
      </div>
      {editable && zone.failure && (
        <LoadFailure
          {...zone.failure}
          message={`Não foi possível ler o fuso da loja, usado nas datas do cupom. ${zone.failure.message}`}
        />
      )}
      {editable && !zone.failure && (
        <section className={BLOCK_CLASS} aria-label="Dados do cupom">
          <h2 className={SECTION_TITLE_CLASS}>Dados do cupom</h2>
          <CouponForm
            initial={couponDraftFrom(coupon, timeZone)}
            saved={coupon}
            timeZone={timeZone}
            timeZoneNote={zone.note ?? storeZoneNote(timeZone)}
            takenCode={taken ? sentCode : null}
            message={save.error && !taken && !gone && errorText(save.error, {}, save.waiting)}
            busy={save.blocked}
            submitLabel="Salvar cupom"
            onSave={handleSave}
            onDirtyChange={handleDirty}
          />
          {/* Região de status: continua no DOM quando vazia. */}
          <p className={CATALOG_STATUS_CLASS} role="status">
            {saved ? 'Cupom salvo.' : ''}
          </p>
        </section>
      )}
      {editable && (
        <section className={BLOCK_CLASS} aria-label="Arquivar">
          <button
            type="button"
            className={`${buttonClass()} self-start`}
            disabled={save.busy}
            onClick={() => setArchiving(true)}
          >
            Arquivar cupom…
          </button>
        </section>
      )}
      {archiving && (
        <ConfirmActionDialog
          title="Arquivar o cupom?"
          description="O cupom deixa de valer e o código não poderá ser usado de novo."
          confirmLabel="Arquivar"
          onConfirm={handleArchive}
          onClose={() => setArchiving(false)}
        />
      )}
    </>
  )
}
