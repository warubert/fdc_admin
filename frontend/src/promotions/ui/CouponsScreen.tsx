'use client'

import Link from 'next/link'
import { useCallback } from 'react'
import { FILTERS_CLASS, MESSAGE_LINK_CLASS } from '../../content/ui/contentStyles'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { errorText } from '../../shared/ui/errorText'
import { SelectField } from '../../shared/ui/Field'
import { ResourceList } from '../../shared/ui/ResourceList'
import { fieldHintClass } from '../../shared/ui/styles'
import { useListAddress } from '../../shared/ui/useListAddress'
import { useLoad } from '../../shared/ui/useLoad'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { COUPON_PAGE_SIZE, loadCoupons } from '../application/couponThunks'
import type { CouponError, CouponStatus } from '../domain/coupon'
import {
  COUPON_STATUS_LABELS,
  formatDiscount,
  formatUses,
  formatValidity,
  situationLabel,
} from '../domain/couponLabels'
import {
  selectCanManageCoupons,
  selectCanReadCoupons,
  selectCoupons,
} from '../state/promotionsSelectors'
import { COUPONS_EYEBROW } from './couponMessages'
import { couponPath, COUPONS_PATH, NEW_COUPON_PATH } from './couponRoute'
import { useNow } from './useNow'
import { useStoreTimeZone } from './useStoreTimeZone'

const STATUS_OPTIONS = [
  { value: '', label: 'Todas' },
  ...Object.entries(COUPON_STATUS_LABELS).map(([value, label]) => ({ value, label })),
]

export function CouponsScreen() {
  const canRead = useAppSelector(selectCanReadCoupons)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageCoupons)
  const now = useNow()
  const zone = useStoreTimeZone()
  const address = useListAddress(COUPONS_PATH, { situacao: Object.keys(COUPON_STATUS_LABELS) })
  const status = (address.values.situacao || undefined) as CouponStatus | undefined
  const load = useCallback(
    () => dispatch(loadCoupons({ status, page: address.page })),
    [dispatch, status, address.page],
  )
  const { loading, error, waiting, reload } = useLoad<CouponError>(load)
  const items = useAppSelector(selectCoupons).items

  return (
    <ResourceList
      title="Cupons"
      eyebrow={COUPONS_EYEBROW}
      create={canManage ? { href: NEW_COUPON_PATH, label: 'Novo cupom' } : undefined}
      filters={
        <>
          <div className={FILTERS_CLASS}>
            <SelectField
              label="Situação"
              hint="“Ativo” inclui programados, vencidos e esgotados."
              value={address.values.situacao}
              options={STATUS_OPTIONS}
              onChange={(situacao) => address.setFilter({ situacao })}
            />
          </div>
          {zone.note && <p className={`mt-3 ${fieldHintClass}`}>{zone.note}</p>}
        </>
      }
      loading={!error && (loading || zone.loading)}
      error={error && errorText(error, {}, waiting)}
      retryDisabled={waiting > 0}
      onRetry={reload}
      emptyText={status ? 'Nenhum cupom com essa situação.' : 'Nenhum cupom ainda.'}
      items={items}
      rowKey={(coupon) => coupon.id}
      columns={[
        {
          label: 'Código',
          cell: (coupon) => (
            <Link href={couponPath(coupon.id)} className={MESSAGE_LINK_CLASS}>
              {coupon.code}
            </Link>
          ),
        },
        { label: 'Desconto', cell: formatDiscount },
        { label: 'Situação', cell: (coupon) => situationLabel(coupon, now) },
        { label: 'Validade', cell: (coupon) => formatValidity(coupon, zone.timeZone) },
        { label: 'Usos', cell: formatUses },
      ]}
      page={address.page}
      pageSize={COUPON_PAGE_SIZE}
      onPage={address.setPage}
    />
  )
}
