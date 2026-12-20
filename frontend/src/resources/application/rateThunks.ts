import type { PageRequest } from '../../catalog/application/ports'
import type { UnknownAction } from '@reduxjs/toolkit'
import type { ThunkAction } from '@reduxjs/toolkit'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import { utcToday } from '../domain/civilDate'
import type {
  CivilDate,
  EffectiveRate,
  LaborRateRequest,
  MachineRateRequest,
  Rate,
  RateOwner,
} from '../domain/rate'
import type { RateIntent } from '../domain/rateIntent'
import { RATE_HISTORY_MAX_PAGES, RATE_HISTORY_PAGE_SIZE } from '../domain/resourcesPagination'
import type { ResourceResult } from '../infrastructure/resourcesHttp'
import type { MachineDeps, WorkCenterDeps } from './ports'
import { createRateThunk } from './resourcesThunk'

export interface RateHistory {
  readonly rates: Rate[]
  /** O teto de páginas foi atingido e pode haver taxas mais antigas ou novas não carregadas. */
  readonly truncated: boolean
}

type Extra = IdentityDeps & WorkCenterDeps & MachineDeps

/** Páginas de 100 até uma página incompleta, no máximo 10 (research R7). */
async function loadAllPages(
  page: (request: PageRequest) => Promise<ResourceResult<Rate[]>>,
): Promise<ResourceResult<RateHistory>> {
  const rates: Rate[] = []
  for (let index = 0; index < RATE_HISTORY_MAX_PAGES; index += 1) {
    const result = await page({
      limit: RATE_HISTORY_PAGE_SIZE,
      offset: index * RATE_HISTORY_PAGE_SIZE,
    })
    if (!result.ok) return result
    rates.push(...result.value)
    if (result.value.length < RATE_HISTORY_PAGE_SIZE)
      return { ok: true, value: { rates, truncated: false } }
  }
  return { ok: true, value: { rates, truncated: true } }
}

/** Histórico completo do dono, ascendente por início. */
export const loadRateHistory = createRateThunk<RateHistory, RateOwner>(
  'resources/rates/loadHistory',
  (owner, extra: Extra) => {
    const signal = extra.requestScope.signal()
    return owner.kind === 'work_center'
      ? loadAllPages((page) => extra.workCenterGateway.listLaborRates(owner.id, page, signal))
      : loadAllPages((page) => extra.machineGateway.listMachineRates(owner.id, page, signal))
  },
)

/** Taxa vigente na data UTC informada. */
export const loadEffectiveRate = createRateThunk<
  EffectiveRate,
  { owner: RateOwner; date: CivilDate }
>('resources/rates/loadEffective', ({ owner, date }, extra: Extra) =>
  owner.kind === 'work_center'
    ? extra.workCenterGateway.getEffectiveLaborRate(owner.id, date, extra.requestScope.signal())
    : extra.machineGateway.getEffectiveMachineRate(owner.id, date, extra.requestScope.signal()),
)

/** Uma escrita por chamada, com a chave da intenção; nunca repetida automaticamente. */
export const addRate = createRateThunk<Rate, { owner: RateOwner; intent: RateIntent }>(
  'resources/rates/add',
  ({ owner, intent }, extra: Extra) =>
    owner.kind === 'work_center'
      ? extra.workCenterGateway.addLaborRate(
          owner.id,
          intent.key,
          intent.request as LaborRateRequest,
        )
      : extra.machineGateway.addMachineRate(
          owner.id,
          intent.key,
          intent.request as MachineRateRequest,
        ),
)

export const cancelRate = createRateThunk<Rate, { owner: RateOwner; rateId: string }>(
  'resources/rates/cancel',
  ({ owner, rateId }, extra: Extra) =>
    owner.kind === 'work_center'
      ? extra.workCenterGateway.cancelLaborRate(owner.id, rateId)
      : extra.machineGateway.cancelMachineRate(owner.id, rateId),
)

/** Chave de idempotência nova para uma intenção de inclusão (gerador injetado no store). */
export const issueRateIdempotencyKey =
  (): ThunkAction<string, IdentityRootState, IdentityDeps & WorkCenterDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    extra.newIdempotencyKey()

/** Data UTC de hoje, pelo relógio injetado no store (o "hoje" do servidor). */
export const readUtcToday =
  (): ThunkAction<CivilDate, IdentityRootState, IdentityDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    utcToday(extra.clock.now())
