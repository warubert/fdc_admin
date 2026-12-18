// Endereços do estoque do material (contracts/ui-material-stock.md).
import { materialHref } from '../../materials/ui/materialsRoute'

export { MATERIALS_PATH, materialHref } from '../../materials/ui/materialsRoute'

/** Página de estoque do material: `/materiais/{id}/estoque`. */
export function materialStockHref(materialId: string): string {
  return `${materialHref(materialId)}/estoque`
}
