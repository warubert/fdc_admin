import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_HEADER_NOWRAP_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { isUnitCode, UNIT_SYMBOLS } from '../../materials/domain/unit'
import { materialKindLabel, quantityText } from '../domain/productionFormat'
import type { PlannedMaterial } from '../domain/productionOrder'
import { PRODUCTION_NUMBER_CLASS } from './productionStyles'

export const unitSymbol = (unit: string): string => (isUnitCode(unit) ? UNIT_SYMBOLS[unit] : unit)

export interface PlannedMaterialsTableProps {
  materials: readonly PlannedMaterial[]
  materialName: (id: string) => string
}

/** Materiais do snapshot da ordem (necessidade com perda planejada), sem custo. */
export function PlannedMaterialsTable({ materials, materialName }: PlannedMaterialsTableProps) {
  return (
    <table className={TABLE_CLASS} aria-label="Materiais">
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Posição
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Material
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Tipo
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Por unidade
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Perda planejada (%)
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Necessidade
          </th>
        </tr>
      </thead>
      <tbody>
        {materials.map((item) => (
          <tr key={item.position} className={TABLE_ROW_CLASS}>
            <td data-label="Posição" className={TABLE_CELL_CLASS}>
              {item.position}
            </td>
            <td data-label="Material" className={TABLE_CELL_CLASS}>
              {materialName(item.materialId)}
            </td>
            <td data-label="Tipo" className={TABLE_CELL_CLASS}>
              {materialKindLabel(item.kind)}
            </td>
            <td
              data-label="Por unidade"
              className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
            >
              {quantityText(item.baseQuantity)} <span>{unitSymbol(item.baseUnit)}</span>
            </td>
            <td
              data-label="Perda planejada (%)"
              className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
            >
              {quantityText(item.plannedLossPercent)}
            </td>
            <td
              data-label="Necessidade"
              className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
            >
              {quantityText(item.requiredQuantity)} <span>{unitSymbol(item.baseUnit)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
