// Apenas para testes: gateway de ficha técnica configurável por resposta, com registro de chamadas.
import {
  createFake,
  type FakeGateway,
  type Responders,
} from '../../../resources/application/testing/fakeResourceGateways'
import type { CatalogErrorKind } from '../../../catalog/domain/category'
import type { EngineeringConflictCode } from '../../domain/engineeringError'
import type {
  ContentRequest,
  SpecificationItem,
  SpecificationOperation,
  SpecificationVersion,
  SpecificationVersionSummary,
} from '../../domain/specification'
import type { PageRequest, Result, SpecificationGateway } from '../ports'

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (
  kind: CatalogErrorKind,
  reason?: EngineeringConflictCode,
): Result<never> => ({
  ok: false,
  error: { kind, ...(reason ? { reason } : {}) },
})

export const VARIANT_ID = '11111111-1111-4111-8111-111111111111'
export const VERSION_ID = '22222222-2222-4222-8222-222222222222'
export const MATERIAL_A = '33333333-3333-4333-8333-333333333333'
export const MATERIAL_B = '44444444-4444-4444-8444-444444444444'
export const CENTER_A = '55555555-5555-4555-8555-555555555555'
export const MACHINE_A = '66666666-6666-4666-8666-666666666666'
export const NEW_VERSION_ID = '99999999-9999-4999-8999-999999999999'
export const PRODUCT_ID = '3f0c9a4e-8a52-4f63-9a4d-1f2b3c4d5e6f'

const uuid = (prefix: string, index: number) =>
  `${prefix}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`

export function summary(
  overrides: Partial<SpecificationVersionSummary> = {},
): SpecificationVersionSummary {
  return {
    id: VERSION_ID,
    variantId: VARIANT_ID,
    versionNumber: 1,
    status: 'draft',
    revision: 1,
    origin: 'empty',
    sourceVersionId: null,
    notes: null,
    createdAt: '2026-12-19T10:00:00Z',
    approvedAt: null,
    obsoletedAt: null,
    ...overrides,
  }
}

export function item(overrides: Partial<SpecificationItem> = {}): SpecificationItem {
  return {
    position: 1,
    materialId: MATERIAL_A,
    kind: 'direct_material',
    quantity: '1.500000',
    unit: 'm',
    baseUnit: 'm',
    baseQuantity: '1.500000',
    plannedLossPercent: '5.0000',
    grossBaseQuantity: '1.575000',
    ...overrides,
  }
}

export function operation(overrides: Partial<SpecificationOperation> = {}): SpecificationOperation {
  return {
    sequence: 10,
    name: 'Corte',
    workCenterId: CENTER_A,
    machineId: null,
    setupMinutes: '5.000000',
    runMinutesPerUnit: '1.500000',
    ...overrides,
  }
}

export function version(overrides: Partial<SpecificationVersion> = {}): SpecificationVersion {
  return { ...summary(), items: [], operations: [], ...overrides }
}

/** `count` versões numeradas (a última é a mais nova), em ordem decrescente de número. */
export const summaries = (count: number, variantId = VARIANT_ID): SpecificationVersionSummary[] =>
  Array.from({ length: count }, (_, index) =>
    summary({
      id: uuid('a', count - index),
      variantId,
      versionNumber: count - index,
      status: 'obsolete',
    }),
  )

/** Responde `listVersions` com a fatia da lista completa pedida por `limit`/`offset`. */
export function paginate<T>(all: T[]) {
  return (_variantId: string, { limit, offset }: PageRequest) =>
    okResult(all.slice(offset, offset + limit))
}

/** Conteúdo enviado → versão salva (derivados iguais à entrada; `revision` + 1). */
export function applyContent(current: SpecificationVersion, request: ContentRequest) {
  return version({
    ...current,
    revision: current.revision + 1,
    notes: request.notes,
    items: request.items.map((input, index) => ({
      position: index + 1,
      materialId: input.materialId,
      kind: input.kind,
      quantity: input.quantity,
      unit: input.unit,
      baseUnit: input.unit,
      baseQuantity: input.quantity,
      plannedLossPercent: input.plannedLossPercent,
      grossBaseQuantity: input.quantity,
    })),
    operations: request.operations.map((input) => ({ ...input })),
  })
}

export type FakeSpecificationGateway = FakeGateway<SpecificationGateway>

/** Padrão: sem versões nem vigente; escritas devolvem o pedido aplicado. */
export function createFakeSpecificationGateway(
  responses: Partial<Responders<SpecificationGateway>> = {},
): FakeSpecificationGateway {
  return createFake<SpecificationGateway>(
    {
      listVersions: okResult([]),
      getCurrent: okResult(null),
      getVersion: (id) => okResult(version({ id })),
      createVersion: (variantId, _key, request) =>
        okResult(
          version({
            id: NEW_VERSION_ID,
            variantId,
            status: 'draft',
            origin: request.sourceVersionId ? 'copy' : 'empty',
            sourceVersionId: request.sourceVersionId,
            notes: request.notes,
          }),
        ),
      replaceContent: (id, request) =>
        okResult(applyContent(version({ id, revision: request.revision }), request)),
      deleteDraft: okResult(undefined),
      approve: (id) =>
        okResult(
          version({
            id,
            status: 'approved',
            approvedAt: '2026-12-19T12:00:00Z',
          }),
        ),
      obsolete: (id) =>
        okResult(
          version({
            id,
            status: 'obsolete',
            approvedAt: '2026-12-19T12:00:00Z',
            obsoletedAt: '2026-12-19T12:30:00Z',
          }),
        ),
    },
    responses,
  )
}
