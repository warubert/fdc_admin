import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { coupon, COUPON_ID } from '../application/testing/fakePromotionsGateway'
import { archiveCoupon, loadCoupon, loadCoupons, saveCoupon } from '../application/couponThunks'
import { initialPromotionsState, promotionsSlice } from './promotionsSlice'

const reduce = promotionsSlice.reducer
const listed = (page = 1, id = 'r') => {
  const arg = { page }
  const pending = reduce(initialPromotionsState, loadCoupons.pending(id, arg))
  return reduce(pending, loadCoupons.fulfilled([coupon()], id, arg))
}

describe('slice promotions', () => {
  it.each([tenantContextReset({ reason: 'switch' }), sessionEnded({ reason: 'logout' as never })])(
    'volta ao inicial em $type',
    (action) => {
      const ready = reduce(listed(), loadCoupon.pending('c', { id: COUPON_ID }))
      expect(ready).not.toEqual(initialPromotionsState)
      expect(reduce(ready, action)).toEqual(initialPromotionsState)
    },
  )

  it('outra consulta limpa a lista, e só a última resposta vale', () => {
    const next = reduce(listed(), loadCoupons.pending('b', { page: 2 }))
    expect(next.list.items).toEqual([])
    const late = reduce(next, loadCoupons.fulfilled([coupon()], 'r', { page: 1 }))
    expect(late.list.items).toEqual([])
  })

  it('salvar e arquivar atualizam o cupom aberto', () => {
    const arg = { id: COUPON_ID }
    let state = reduce(initialPromotionsState, loadCoupon.pending('c', arg))
    state = reduce(state, loadCoupon.fulfilled(coupon(), 'c', arg))
    const saved = coupon({ usageLimit: 5 })
    state = reduce(state, saveCoupon.fulfilled(saved, 's', { id: COUPON_ID, input: {} as never }))
    expect(state.coupon.data).toEqual(saved)
    const archived = coupon({ status: 'archived' })
    state = reduce(state, archiveCoupon.fulfilled(archived, 'a', arg))
    expect(state.coupon.data).toEqual(archived)
  })
})
