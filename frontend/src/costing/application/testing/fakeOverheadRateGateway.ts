// Apenas para testes: gateway da taxa de overhead configurável por resposta, com registro de
// chamadas.
import type { CatalogErrorKind } from '../../../catalog/domain/category'
import {
  createFake,
  type FakeGateway,
  type Responders,
} from '../../../resources/application/testing/fakeResourceGateways'
import type { CostingConflictCode } from '../../domain/costingError'
import type { OverheadRateGateway, PageRequest, Result } from '../ports'
import {
  effectiveOverheadRate,
  NEW_OVERHEAD_RATE_ID,
  overheadRate,
  REFERENCE_DATE,
} from './costingFixtures'

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (kind: CatalogErrorKind, code?: CostingConflictCode): Result<never> => ({
  ok: false,
  error: code ? { kind, code } : { kind },
})

/** Responde `listOverheadRates` com a fatia da lista completa pedida por `limit`/`offset`. */
export function paginate<T>(all: T[]) {
  return ({ limit, offset }: PageRequest) => okResult(all.slice(offset, offset + limit))
}

export type FakeOverheadRateGateway = FakeGateway<OverheadRateGateway>

/** Padrão: sem histórico e sem taxa vigente; criar e cancelar devolvem a taxa aplicada. */
export function createFakeOverheadRateGateway(
  responses: Partial<Responders<OverheadRateGateway>> = {},
): FakeOverheadRateGateway {
  return createFake<OverheadRateGateway>(
    {
      listOverheadRates: okResult([]),
      getEffectiveOverheadRate: okResult(effectiveOverheadRate(null, REFERENCE_DATE)),
      createOverheadRate: (_key, request) =>
        okResult(
          overheadRate({
            id: NEW_OVERHEAD_RATE_ID,
            hourlyRate: request.hourly_rate,
            effectiveFrom: request.effective_from,
          }),
        ),
      cancelOverheadRate: (rateId) =>
        okResult(
          overheadRate({ id: rateId, status: 'cancelled', cancelledAt: '2026-12-19T12:00:00Z' }),
        ),
    },
    responses,
  )
}
