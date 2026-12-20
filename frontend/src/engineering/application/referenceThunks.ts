import type { IdentityDeps } from '../../identity/application/ports'
import type { ProductDeps, VariantDeps } from '../../catalog/application/ports'
import type { Product } from '../../catalog/domain/product'
import type { Variant } from '../../catalog/domain/variant'
import type { MaterialDeps } from '../../materials/application/ports'
import type { Material } from '../../materials/domain/material'
import type { UnitCode } from '../../materials/domain/unit'
import { loadIndexPages, type ResourceIndex } from '../../resources/application/indexPages'
import type { MachineDeps, WorkCenterDeps } from '../../resources/application/ports'
import type { Machine, WorkCenter } from '../../resources/domain/resource'
import type { EngineeringError } from '../domain/engineeringError'
import type { SpecificationVersionSummary } from '../domain/specification'
import { engineeringThunks } from './engineeringThunk'
import type { EngineeringDeps } from './ports'

type Extra = IdentityDeps &
  EngineeringDeps &
  MaterialDeps &
  WorkCenterDeps &
  MachineDeps &
  ProductDeps &
  VariantDeps

const createReferenceThunk = engineeringThunks<
  EngineeringDeps & MaterialDeps & WorkCenterDeps & MachineDeps & ProductDeps & VariantDeps
>()

type Outcome<T> = { ok: true; value: T } | { ok: false; error: EngineeringError }
type Foreign<T> = { ok: true; value: T } | { ok: false; error: { kind: EngineeringError['kind'] } }

/** Falhas de gateways de outros domínios: só o tipo do erro interessa aqui. */
function onlyKind<T>(result: Foreign<T>): Outcome<T> {
  return result.ok ? result : { ok: false, error: { kind: result.error.kind } }
}

/** Índice de materiais (qualquer estado), páginas de 100, teto de 1.000 (research R7). */
export const loadMaterialReferences = createReferenceThunk<ResourceIndex<Material>>(
  'engineering/references/materials',
  async (_, extra: Extra) =>
    onlyKind(
      await loadIndexPages((page) => extra.materialGateway.list(page, extra.requestScope.signal())),
    ),
)

export const loadWorkCenterReferences = createReferenceThunk<ResourceIndex<WorkCenter>>(
  'engineering/references/workCenters',
  async (_, extra: Extra) =>
    onlyKind(
      await loadIndexPages((page) =>
        extra.workCenterGateway.list(page, extra.requestScope.signal()),
      ),
    ),
)

export const loadMachineReferences = createReferenceThunk<ResourceIndex<Machine>>(
  'engineering/references/machines',
  async (_, extra: Extra) =>
    onlyKind(
      await loadIndexPages((page) =>
        extra.machineGateway.list({ ...page, workCenterId: null }, extra.requestScope.signal()),
      ),
    ),
)

/** Unidades permitidas do material: a base e as conversões habilitadas (estado local). */
export const loadMaterialUnits = createReferenceThunk<UnitCode[], { materialId: string }>(
  'engineering/references/materialUnits',
  async ({ materialId }, extra: Extra) => {
    const result = await extra.materialGateway.get(materialId, extra.requestScope.signal())
    if (!result.ok) return onlyKind(result)
    const { material, conversions } = result.value
    const units = [material.baseUnit, ...conversions.map((conversion) => conversion.unitCode)]
    return { ok: true as const, value: units.filter((unit, at) => units.indexOf(unit) === at) }
  },
)

/** Produtos para o diálogo de cópia; o resultado é devolvido sem gravar no store. */
export const loadCopyProducts = createReferenceThunk<ResourceIndex<Product>>(
  'engineering/copy/products',
  async (_, extra: Extra) =>
    onlyKind(
      await loadIndexPages((page) => extra.productGateway.list(page, extra.requestScope.signal())),
    ),
)

export const loadCopyVariants = createReferenceThunk<ResourceIndex<Variant>, { productId: string }>(
  'engineering/copy/variants',
  async ({ productId }, extra: Extra) =>
    onlyKind(
      await loadIndexPages(({ limit, offset }) =>
        extra.variantGateway.list(productId, { limit, offset }, extra.requestScope.signal()),
      ),
    ),
)

export const loadCopyVersions = createReferenceThunk<
  ResourceIndex<SpecificationVersionSummary>,
  { variantId: string }
>('engineering/copy/versions', ({ variantId }, extra: Extra) =>
  loadIndexPages(({ limit, offset }) =>
    extra.specificationGateway.listVersions(
      variantId,
      { limit, offset },
      extra.requestScope.signal(),
    ),
  ),
)
