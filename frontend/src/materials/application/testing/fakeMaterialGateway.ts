// Apenas para testes: gateway de materiais configurável por resposta, com registro de chamadas.
import { failResult, okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import type { Conversion } from '../../domain/conversion'
import type {
  Material,
  MaterialCreateInput,
  MaterialDetails,
  MaterialStatus,
  MaterialUpdateInput,
} from '../../domain/material'
import type { Unit, UnitCode } from '../../domain/unit'
import type { UnitCost } from '../../domain/unitCost'
import type { MaterialGateway, MaterialPageRequest, Result } from '../ports'

export { failResult, okResult }

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeMaterialResponses {
  listUnits: Responder<[AbortSignal | undefined], Unit[]>
  list: Responder<[MaterialPageRequest, AbortSignal | undefined], Material[]>
  get: Responder<[string, AbortSignal | undefined], MaterialDetails>
  create: Responder<[MaterialCreateInput], MaterialDetails>
  update: Responder<[string, MaterialUpdateInput], MaterialDetails>
  setStatus: Responder<[string, MaterialStatus], MaterialDetails>
  setUnitCost: Responder<[string, UnitCost | null], void>
  addConversion: Responder<[string, UnitCode], Conversion>
  removeConversion: Responder<[string, UnitCode], void>
}

export interface FakeMaterialGateway extends MaterialGateway {
  calls: {
    listUnits: { signal: AbortSignal | undefined }[]
    list: {
      limit: number
      offset: number
      status: MaterialStatus | null
      signal: AbortSignal | undefined
    }[]
    get: { id: string; signal: AbortSignal | undefined }[]
    create: MaterialCreateInput[]
    update: { id: string; input: MaterialUpdateInput }[]
    setStatus: { id: string; status: MaterialStatus }[]
    setUnitCost: { id: string; unitCost: UnitCost | null }[]
    addConversion: { id: string; unitCode: UnitCode }[]
    removeConversion: { id: string; unitCode: UnitCode }[]
  }
  respond<K extends keyof FakeMaterialResponses>(
    method: K,
    responder: FakeMaterialResponses[K],
  ): void
}

export const MATERIAL_ID = '11111111-1111-4111-8111-111111111111'

export const UNITS: Unit[] = [
  { code: 'unit', dimension: 'count' },
  { code: 'g', dimension: 'mass' },
  { code: 'kg', dimension: 'mass' },
  { code: 'cm', dimension: 'length' },
  { code: 'm', dimension: 'length' },
  { code: 'ml', dimension: 'volume' },
  { code: 'l', dimension: 'volume' },
]

export function material(overrides: Partial<Material> = {}): Material {
  return {
    id: MATERIAL_ID,
    name: 'Tecido algodão',
    categoryId: 'mc-1',
    categoryName: 'Tecidos',
    baseUnit: 'm',
    status: 'active',
    unitCost: '24.000000',
    unitCostUpdatedAt: '2026-12-20T13:00:00Z',
    photo: null,
    ...overrides,
  }
}

export function conversion(overrides: Partial<Conversion> = {}): Conversion {
  return { unitCode: 'm', baseUnit: 'm', factorToBase: '1.000000', ...overrides }
}

export function materialDetails(
  overrides: Partial<Material> = {},
  conversions?: Conversion[],
): MaterialDetails {
  const item = material(overrides)
  return {
    material: item,
    conversions: conversions ?? [conversion({ unitCode: item.baseUnit, baseUnit: item.baseUnit })],
  }
}

export function materials(count: number): Material[] {
  return Array.from({ length: count }, (_, index) =>
    material({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      name: `Material ${index + 1}`,
    }),
  )
}

/** Responde `list` com a fatia da lista completa pedida por `limit`/`offset`. */
export function paginateMaterials(all: Material[]) {
  return ({ limit, offset }: MaterialPageRequest) => okResult(all.slice(offset, offset + limit))
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Padrão: unidades do catálogo, lista vazia e material "Tecido algodão" em metros. */
export function createFakeMaterialGateway(
  responses: Partial<FakeMaterialResponses> = {},
): FakeMaterialGateway {
  const current: FakeMaterialResponses = {
    listUnits: okResult(UNITS),
    list: okResult([]),
    get: (id) => okResult(materialDetails({ id })),
    create: (input) =>
      okResult(
        materialDetails({
          name: input.name,
          categoryId: input.categoryId,
          baseUnit: input.baseUnit,
        }),
      ),
    update: (id, input) =>
      okResult(materialDetails({ id, name: input.name, categoryId: input.categoryId })),
    setStatus: (id, status) => okResult(materialDetails({ id, status })),
    setUnitCost: okResult(undefined),
    addConversion: (_id, unitCode) => okResult(conversion({ unitCode, factorToBase: '0.010000' })),
    removeConversion: okResult(undefined),
    ...responses,
  }
  const calls: FakeMaterialGateway['calls'] = {
    listUnits: [],
    list: [],
    get: [],
    create: [],
    update: [],
    setStatus: [],
    setUnitCost: [],
    addConversion: [],
    removeConversion: [],
  }
  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    listUnits(signal) {
      calls.listUnits.push({ signal })
      return run(current.listUnits, [signal])
    },
    list(page, signal) {
      calls.list.push({ ...page, signal })
      return run(current.list, [page, signal])
    },
    get(id, signal) {
      calls.get.push({ id, signal })
      return run(current.get, [id, signal])
    },
    create(input) {
      calls.create.push(input)
      return run(current.create, [input])
    },
    update(id, input) {
      calls.update.push({ id, input })
      return run(current.update, [id, input])
    },
    setStatus(id, status) {
      calls.setStatus.push({ id, status })
      return run(current.setStatus, [id, status])
    },
    setUnitCost(id, unitCost) {
      calls.setUnitCost.push({ id, unitCost })
      return run(current.setUnitCost, [id, unitCost])
    },
    addConversion(id, unitCode) {
      calls.addConversion.push({ id, unitCode })
      return run(current.addConversion, [id, unitCode])
    },
    removeConversion(id, unitCode) {
      calls.removeConversion.push({ id, unitCode })
      return run(current.removeConversion, [id, unitCode])
    },
  }
}
