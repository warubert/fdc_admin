import { createAuthorizedClient } from '../../api/client'
import type { paths as EngineeringPaths } from '../../api/generated/engineering'
import type { CredentialStore } from '../../identity/application/ports'
import type { SpecificationGateway } from '../application/ports'
import type { SpecificationVersion } from '../domain/specification'
import {
  attempt,
  engineeringErrorFrom,
  unexpected,
  type EngineeringOperation,
  type EngineeringResult,
} from './engineeringHttp'
import { toCurrent, toVersion, toVersionList } from './specificationDto'

export interface HttpSpecificationGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const VERSIONS = '/api/v1/admin/engineering/variants/{variant_id}/specification-versions'
const CURRENT = '/api/v1/admin/engineering/variants/{variant_id}/specification-versions/current'
const ITEM = '/api/v1/admin/engineering/specification-versions/{version_id}'
const APPROVE = '/api/v1/admin/engineering/specification-versions/{version_id}/approve'
const OBSOLETE = '/api/v1/admin/engineering/specification-versions/{version_id}/obsolete'

interface Raw {
  data?: unknown
  error?: unknown
  response: Response
}

/** Resposta de uma versão: status esperado, tradução e id (e variante) iguais aos pedidos. */
function versionResult(
  { data, error, response }: Raw,
  expected: number,
  operation: EngineeringOperation,
  expectedId?: string,
  expectedVariantId?: string,
): EngineeringResult<SpecificationVersion> {
  if (response.status !== expected) return engineeringErrorFrom(response, error, operation)
  const value = toVersion(data, expectedVariantId)
  if (!value || (expectedId !== undefined && value.id !== expectedId)) return unexpected()
  return { ok: true, value }
}

/**
 * Gateway de ficha técnica sobre o cliente tipado autenticado. Só as consultas são repetidas
 * após renovar a sessão; as escritas nunca são repetidas. Nada é registrado em log.
 */
export function createHttpSpecificationGateway(
  options: HttpSpecificationGatewayOptions,
): SpecificationGateway {
  const client = createAuthorizedClient<EngineeringPaths>(options)

  return {
    listVersions: (variantId, { limit, offset }, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(VERSIONS, {
          params: { path: { variant_id: variantId }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return engineeringErrorFrom(response, error, 'listVersions')
        const items = toVersionList(data as unknown, variantId)
        return items ? { ok: true as const, value: items } : unexpected()
      }),

    getCurrent: (variantId, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(CURRENT, {
          params: { path: { variant_id: variantId } },
          signal,
        })
        if (response.status !== 200) return engineeringErrorFrom(response, error, 'getCurrent')
        const current = toCurrent(data as unknown, variantId)
        return current ? { ok: true as const, value: current.version } : unexpected()
      }),

    getVersion: (versionId, signal) =>
      attempt(async () => {
        const result = await client.GET(ITEM, {
          params: { path: { version_id: versionId } },
          signal,
        })
        return versionResult(result, 200, 'getVersion', versionId)
      }),

    createVersion: (variantId, idempotencyKey, request) =>
      attempt(async () => {
        const result = await client.POST(VERSIONS, {
          params: {
            path: { variant_id: variantId },
            header: { 'Idempotency-Key': idempotencyKey },
          },
          body: { source_version_id: request.sourceVersionId, notes: request.notes },
        })
        return versionResult(result, 201, 'createVersion', undefined, variantId)
      }),

    replaceContent: (versionId, request) =>
      attempt(async () => {
        const result = await client.PUT(ITEM, {
          params: { path: { version_id: versionId } },
          body: {
            revision: request.revision,
            notes: request.notes,
            items: request.items.map((item) => ({
              material_id: item.materialId,
              kind: item.kind,
              quantity: item.quantity,
              unit: item.unit,
              planned_loss_percent: item.plannedLossPercent,
            })),
            operations: request.operations.map((operation) => ({
              sequence: operation.sequence,
              name: operation.name,
              work_center_id: operation.workCenterId,
              machine_id: operation.machineId,
              setup_minutes: operation.setupMinutes,
              run_minutes_per_unit: operation.runMinutesPerUnit,
            })),
          },
        })
        return versionResult(result, 200, 'replaceContent', versionId)
      }),

    deleteDraft: (versionId) =>
      attempt(async () => {
        const { error, response } = await client.DELETE(ITEM, {
          params: { path: { version_id: versionId } },
        })
        return response.status === 204
          ? { ok: true as const, value: undefined }
          : engineeringErrorFrom(response, error, 'deleteDraft')
      }),

    approve: (versionId, revision) =>
      attempt(async () => {
        const result = await client.POST(APPROVE, {
          params: { path: { version_id: versionId } },
          body: { revision },
        })
        return versionResult(result, 200, 'approve', versionId)
      }),

    obsolete: (versionId) =>
      attempt(async () => {
        const result = await client.POST(OBSOLETE, {
          params: { path: { version_id: versionId } },
        })
        return versionResult(result, 200, 'obsolete', versionId)
      }),
  }
}
