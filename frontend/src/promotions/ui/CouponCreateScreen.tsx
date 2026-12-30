'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { AmbiguousCreation } from '../../content/ui/AmbiguousCreation'
import { BLOCK_CLASS } from '../../content/ui/contentStyles'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { errorText } from '../../shared/ui/errorText'
import { LoadFailure, Loading, ScreenHeader } from '../../shared/ui/ScreenStates'
import { useAction } from '../../shared/ui/useAction'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { createCoupon } from '../application/couponThunks'
import {
  emptyCouponDraft,
  toCouponInput,
  type Coupon,
  type CouponDraft,
  type CouponError,
} from '../domain/coupon'
import { selectCanManageCoupons, selectCanReadCoupons } from '../state/promotionsSelectors'
import { CouponForm } from './CouponForm'
import { COUPONS_EYEBROW, storeZoneNote } from './couponMessages'
import { couponPath, COUPONS_PATH } from './couponRoute'
import { useStoreTimeZone } from './useStoreTimeZone'

export function CouponCreateScreen() {
  const canRead = useAppSelector(selectCanReadCoupons)
  const canManage = useAppSelector(selectCanManageCoupons)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead || !canManage) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const zone = useStoreTimeZone()
  const create = useAction<CouponError>()
  const [sentCode, setSentCode] = useState<string | null>(null)
  const { error } = create

  async function save(draft: CouponDraft) {
    const input = toCouponInput(draft, zone.timeZone)
    setSentCode(input.code)
    const result = await create.run<Coupon>(() => dispatch(createCoupon(input)))
    if (!result.ok) return null
    router.push(couponPath(result.value.id))
    return draft
  }

  // Depois de uma resposta ambígua, o envio só volta quando a pessoa confere a lista.
  const ambiguous = isAmbiguous(error)
  const taken = error?.kind === 'conflict'
  const message =
    !error || taken ? null : ambiguous ? (
      <AmbiguousCreation
        list="cupons"
        href={COUPONS_PATH}
        linkText="Ir para a lista"
        onAcknowledge={create.clear}
      />
    ) : (
      errorText(error, {}, create.waiting)
    )

  return (
    <section>
      <ScreenHeader title="Novo cupom" eyebrow={COUPONS_EYEBROW} />
      {zone.loading && <Loading />}
      {zone.failure && (
        <LoadFailure
          {...zone.failure}
          message={`Não foi possível ler o fuso da loja, usado nas datas do cupom. ${zone.failure.message}`}
        />
      )}
      {!zone.loading && !zone.failure && (
        <div className={BLOCK_CLASS}>
          <CouponForm
            initial={emptyCouponDraft()}
            timeZone={zone.timeZone}
            timeZoneNote={zone.note ?? storeZoneNote(zone.timeZone)}
            takenCode={taken ? sentCode : null}
            message={message}
            busy={create.blocked || ambiguous}
            submitLabel="Criar cupom"
            onSave={save}
          />
        </div>
      )}
    </section>
  )
}
