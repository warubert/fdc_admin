// Apenas para testes: gateway da ficha de custos configurável, com registro de chamadas.
import type { VariantCostInput, VariantCosts } from '../../domain/variantCosts'
import type { Result, VariantCostGateway } from '../ports'
import { okResult } from './fakeCategoryGateway'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeVariantCostResponses {
  get: Responder<[string, AbortSignal | undefined], VariantCosts>
  save: Responder<[string, VariantCostInput], void>
}

export interface FakeVariantCostGateway extends VariantCostGateway {
  calls: {
    get: { variantId: string; signal: AbortSignal | undefined }[]
    save: { variantId: string; input: VariantCostInput }[]
  }
  respond<K extends keyof FakeVariantCostResponses>(
    method: K,
    responder: FakeVariantCostResponses[K],
  ): void
}

/** Ficha com um material (Tecido, 1,5 m a R$ 20) e todos os valores calculados. */
export function variantCosts(overrides: Partial<VariantCosts> = {}): VariantCosts {
  return {
    variantId: 'v-1',
    lines: [
      {
        materialId: '11111111-1111-4111-8111-111111111111',
        materialName: 'Tecido algodão',
        baseUnit: 'm',
        quantity: '1.5',
        unitCost: '20.000000',
        cost: '30.00',
      },
    ],
    laborCost: '12.00',
    machineCost: '3.20',
    lossPercent: '10.00',
    materialsCost: '30.00',
    lossCost: '3.00',
    totalCost: '48.20',
    effectivePrice: '89.90',
    margin: '41.70',
    marginPercent: '46.38',
    materialsWithoutCost: [],
    ...overrides,
  }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Padrão: ficha vazia com custos zerados (como a de uma variante nova) e gravação aceita. */
export function createFakeVariantCostGateway(
  responses: Partial<FakeVariantCostResponses> = {},
): FakeVariantCostGateway {
  const current: FakeVariantCostResponses = {
    get: (variantId) =>
      okResult(
        variantCosts({
          variantId,
          lines: [],
          laborCost: '0.00',
          machineCost: '0.00',
          lossPercent: '0.00',
          materialsCost: '0.00',
          lossCost: '0.00',
          totalCost: '0.00',
          margin: '89.90',
          marginPercent: '100.00',
        }),
      ),
    save: okResult(undefined),
    ...responses,
  }
  const calls: FakeVariantCostGateway['calls'] = { get: [], save: [] }
  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    get(variantId, signal) {
      calls.get.push({ variantId, signal })
      return run(current.get, [variantId, signal])
    },
    save(variantId, input) {
      calls.save.push({ variantId, input })
      return run(current.save, [variantId, input])
    },
  }
}
