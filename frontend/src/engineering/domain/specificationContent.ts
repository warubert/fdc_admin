// Conteúdo inteiro da versão para o `PUT`: funções puras que montam o pedido a partir do conteúdo
// salvo e de uma mudança (research R4). Não mutam a entrada.
import type {
  ContentRequest,
  ItemInput,
  OperationInput,
  SpecificationVersion,
} from './specification'

export function toContentRequest(version: SpecificationVersion): ContentRequest {
  return {
    revision: version.revision,
    notes: version.notes,
    items: version.items.map((item) => ({
      materialId: item.materialId,
      kind: item.kind,
      quantity: item.quantity,
      unit: item.unit,
      plannedLossPercent: item.plannedLossPercent,
    })),
    operations: version.operations.map((operation) => ({
      sequence: operation.sequence,
      name: operation.name,
      workCenterId: operation.workCenterId,
      machineId: operation.machineId,
      setupMinutes: operation.setupMinutes,
      runMinutesPerUnit: operation.runMinutesPerUnit,
    })),
  }
}

const replaceAt = <T>(list: readonly T[], index: number, value: T): T[] =>
  list.map((current, at) => (at === index ? value : current))
const removeAt = <T>(list: readonly T[], index: number): T[] => list.filter((_, at) => at !== index)

export const withItemAdded = (request: ContentRequest, item: ItemInput): ContentRequest => ({
  ...request,
  items: [...request.items, item],
})
export const withItemReplaced = (
  request: ContentRequest,
  index: number,
  item: ItemInput,
): ContentRequest => ({ ...request, items: replaceAt(request.items, index, item) })
export const withItemRemoved = (request: ContentRequest, index: number): ContentRequest => ({
  ...request,
  items: removeAt(request.items, index),
})

export const withOperationAdded = (
  request: ContentRequest,
  operation: OperationInput,
): ContentRequest => ({ ...request, operations: [...request.operations, operation] })
export const withOperationReplaced = (
  request: ContentRequest,
  index: number,
  operation: OperationInput,
): ContentRequest => ({ ...request, operations: replaceAt(request.operations, index, operation) })
export const withOperationRemoved = (request: ContentRequest, index: number): ContentRequest => ({
  ...request,
  operations: removeAt(request.operations, index),
})

export const withNotes = (request: ContentRequest, notes: string | null): ContentRequest => ({
  ...request,
  notes,
})
