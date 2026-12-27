import type { RequestScope } from '../../identity/application/ports'
import type { PageRequest, Result } from '../../catalog/application/ports'
import type { Conversion } from '../domain/conversion'
import type { MaterialCategory, MaterialCategoryInput } from '../domain/materialCategory'
import type {
  Material,
  MaterialCreateInput,
  MaterialDetails,
  MaterialStatus,
  MaterialUpdateInput,
} from '../domain/material'
import type { Unit, UnitCode } from '../domain/unit'
import type { UnitCost } from '../domain/unitCost'

export type { PageRequest, Result } from '../../catalog/application/ports'
export type { MaterialCategoryInput } from '../domain/materialCategory'
export type { MaterialCreateInput, MaterialUpdateInput } from '../domain/material'

/** Consulta da lista de materiais; `status: null` = todos os estados. */
export interface MaterialPageRequest extends PageRequest {
  status: MaterialStatus | null
}

/** Porta para as categorias de material (contracts/materials-gateways.md); nunca lança. */
export interface MaterialCategoryGateway {
  list(page: PageRequest, signal?: AbortSignal): Promise<Result<MaterialCategory[]>>
  create(input: MaterialCategoryInput): Promise<Result<MaterialCategory>>
  rename(id: string, input: MaterialCategoryInput): Promise<Result<MaterialCategory>>
  remove(id: string): Promise<Result<void>>
}

/** Porta para materiais, unidades e conversões; nunca lança. */
export interface MaterialGateway {
  listUnits(signal?: AbortSignal): Promise<Result<Unit[]>>
  list(page: MaterialPageRequest, signal?: AbortSignal): Promise<Result<Material[]>>
  get(id: string, signal?: AbortSignal): Promise<Result<MaterialDetails>>
  create(input: MaterialCreateInput): Promise<Result<MaterialDetails>>
  update(id: string, input: MaterialUpdateInput): Promise<Result<MaterialDetails>>
  setStatus(id: string, status: MaterialStatus): Promise<Result<MaterialDetails>>
  /** Grava (texto exato) ou limpa (`null`) o custo unitário; o servidor responde sem corpo. */
  setUnitCost(id: string, unitCost: UnitCost | null): Promise<Result<void>>
  /** Envia só o código da unidade; o fator é do servidor. */
  addConversion(id: string, unitCode: UnitCode): Promise<Result<Conversion>>
  removeConversion(id: string, unitCode: UnitCode): Promise<Result<void>>
}

/** Dependências por agregado: cada grupo de thunks pede só a porta que usa (ISP). */
export interface MaterialCategoryDeps {
  materialCategoryGateway: MaterialCategoryGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
}

export interface MaterialDeps {
  materialGateway: MaterialGateway
  requestScope: RequestScope
}

export type MaterialsDeps = MaterialCategoryDeps & MaterialDeps
