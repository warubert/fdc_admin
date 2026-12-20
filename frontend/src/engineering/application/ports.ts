import type { PageRequest } from '../../catalog/application/ports'
import type { RequestScope } from '../../identity/application/ports'
import type {
  ContentRequest,
  CreateVersionRequest,
  SpecificationVersion,
  SpecificationVersionSummary,
} from '../domain/specification'
import type { EngineeringResult as Result } from '../infrastructure/engineeringHttp'

export type { PageRequest, Result }

/**
 * Porta da API de ficha técnica e roteiro (contracts/engineering-gateway.md); nunca lança.
 * Consultas recebem `signal`; escritas nunca são repetidas pelo gateway.
 */
export interface SpecificationGateway {
  listVersions(
    variantId: string,
    page: PageRequest,
    signal?: AbortSignal,
  ): Promise<Result<SpecificationVersionSummary[]>>
  /** `value: null` = a variante não tem versão vigente. */
  getCurrent(variantId: string, signal?: AbortSignal): Promise<Result<SpecificationVersion | null>>
  getVersion(versionId: string, signal?: AbortSignal): Promise<Result<SpecificationVersion>>
  /** `idempotencyKey` identifica a intenção; a mesma chave nunca cria duas versões. */
  createVersion(
    variantId: string,
    idempotencyKey: string,
    request: CreateVersionRequest,
  ): Promise<Result<SpecificationVersion>>
  /** Substitui o conteúdo inteiro; sem chave de idempotência. */
  replaceContent(versionId: string, request: ContentRequest): Promise<Result<SpecificationVersion>>
  deleteDraft(versionId: string): Promise<Result<void>>
  approve(versionId: string, revision: number): Promise<Result<SpecificationVersion>>
  obsolete(versionId: string): Promise<Result<SpecificationVersion>>
}

export interface EngineeringDeps {
  specificationGateway: SpecificationGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
  newIdempotencyKey: () => string
}
