import { createSlice } from '@reduxjs/toolkit'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  failLoad,
  finishLoad,
  idleEntry,
  startLoad,
  type LoadEntry,
} from '../../shared/state/loadEntry'
import {
  archiveCoupon,
  createCoupon,
  loadCoupon,
  loadCoupons,
  saveCoupon,
} from '../application/couponThunks'
import type { Coupon, CouponError, CouponStatus } from '../domain/coupon'

/** Cupons da loja ativa, só em memória. */
export interface PromotionsState {
  list: LoadEntry<CouponError> & {
    query: { status?: CouponStatus; page: number }
    items: Coupon[]
  }
  coupon: LoadEntry<CouponError> & { id: string | null; data: Coupon | null }
}

export const initialPromotionsState: PromotionsState = {
  list: { ...idleEntry, query: { page: 1 }, items: [] },
  coupon: { ...idleEntry, id: null, data: null },
}

export const promotionsSlice = createSlice({
  name: 'promotions',
  initialState: initialPromotionsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, () => initialPromotionsState)
      .addCase(sessionEnded, () => initialPromotionsState)
      .addCase(loadCoupons.pending, ({ list }, action) => {
        const { status, page } = action.meta.arg
        if (list.query.status !== status || list.query.page !== page) list.items = []
        list.query = { status, page }
        startLoad(list, action.meta.requestId)
      })
      .addCase(loadCoupons.fulfilled, ({ list }, action) => {
        if (finishLoad(list, action.meta)) list.items = action.payload
      })
      .addCase(loadCoupons.rejected, ({ list }, action) => {
        failLoad(list, action.meta, action.payload)
      })
      .addCase(loadCoupon.pending, ({ coupon }, action) => {
        const { id } = action.meta.arg
        if (coupon.id !== id) coupon.data = null
        coupon.id = id
        startLoad(coupon, action.meta.requestId)
      })
      .addCase(loadCoupon.fulfilled, ({ coupon }, action) => {
        if (finishLoad(coupon, action.meta)) coupon.data = action.payload
      })
      .addCase(loadCoupon.rejected, ({ coupon }, action) => {
        failLoad(coupon, action.meta, action.payload)
      })
      .addCase(createCoupon.fulfilled, (state, action) => {
        state.coupon = {
          ...idleEntry,
          status: 'ready',
          id: action.payload.id,
          data: action.payload,
        }
      })

    // A resposta é a visão atual: substitui o dado e invalida leituras em voo.
    for (const thunk of [saveCoupon, archiveCoupon]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        const data = action.payload
        if (state.coupon.id !== data.id) return
        state.coupon = { ...idleEntry, status: 'ready', id: data.id, data }
      })
    }
  },
})
