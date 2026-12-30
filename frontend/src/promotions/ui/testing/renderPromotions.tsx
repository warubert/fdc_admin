// Apenas para testes: cupons com loja ativa, relógio fixo e gateways falsos.
import type { ReactElement } from 'react'
import {
  createFakeStorefrontGateway,
  type FakeStorefrontGateway,
} from '../../../storefront/application/testing/fakeStorefrontGateway'
import { renderStorefront } from '../../../storefront/ui/testing/renderStorefront'
import {
  COUPON_NOW,
  createFakePromotionsGateway,
  type FakePromotionsGateway,
} from '../../application/testing/fakePromotionsGateway'

export { switchStore } from '../../../storefront/ui/testing/renderStorefront'

const STOREFRONT = 'storefront.content.read'
/** Proprietário e administrador. */
export const MANAGE = ['promotions.read', 'promotions.manage', STOREFRONT]
/** Auditor. */
export const READ = ['promotions.read', STOREFRONT]

export async function renderPromotions(
  ui: ReactElement,
  {
    permissions = MANAGE,
    betaPermissions,
    promotionsGateway = createFakePromotionsGateway(),
    storefrontGateway = createFakeStorefrontGateway(),
  }: {
    permissions?: string[]
    betaPermissions?: string[]
    promotionsGateway?: FakePromotionsGateway
    storefrontGateway?: FakeStorefrontGateway
  } = {},
) {
  const rendered = await renderStorefront(ui, {
    permissions,
    betaPermissions,
    storefrontGateway,
    deps: { promotionsGateway, clock: { now: () => COUPON_NOW * 1000 } },
  })
  return { ...rendered, promotionsGateway }
}
