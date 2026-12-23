// Texto de uma pendência da estimativa (data-model.md › `Pendency`). Sem React, Next, Redux ou HTTP.
import { referenceLabel, type ReferenceDisplay } from '../../engineering/domain/specificationFormat'
import type { Pendency } from './variantCost'

/** Referências já resolvidas por identificador (índices de materiais, centros e máquinas). */
export interface PendencyLookup {
  readonly materials: ReadonlyMap<string, ReferenceDisplay>
  readonly workCenters: ReadonlyMap<string, ReferenceDisplay>
  readonly machines: ReadonlyMap<string, ReferenceDisplay>
}

/** Quando a referência não é conhecida, mostra o identificador abreviado (etapa 11). */
export function pendencyLabel(pendency: Pendency, lookup: PendencyLookup): string {
  switch (pendency.kind) {
    case 'material_without_cost': {
      const id = pendency.materialId ?? ''
      return `Material ${referenceLabel(lookup.materials.get(id), id)} sem custo médio`
    }
    case 'labor_rate_missing': {
      const id = pendency.workCenterId ?? ''
      return `Centro ${referenceLabel(lookup.workCenters.get(id), id)} sem taxa de mão de obra vigente`
    }
    case 'machine_rate_missing': {
      const id = pendency.machineId ?? ''
      return `Máquina ${referenceLabel(lookup.machines.get(id), id)} sem taxa vigente`
    }
    case 'overhead_rate_missing':
      return 'Loja sem taxa de overhead vigente'
  }
}
