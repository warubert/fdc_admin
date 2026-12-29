import type { ReactNode } from 'react'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'

export interface Column<T> {
  readonly label: string
  readonly cell: (row: T) => ReactNode
}

/** Tabela que vira cartões em tela pequena: o rótulo de cada célula vem de `data-label`. */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
}: {
  label: string
  columns: readonly Column<T>[]
  rows: readonly T[]
  rowKey: (row: T) => string
}) {
  return (
    <table className={`mt-4 ${TABLE_CLASS}`} aria-label={label}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {columns.map((column) => (
            <th key={column.label} scope="col" className={TABLE_HEADER_CLASS}>
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} className={TABLE_ROW_CLASS}>
            {columns.map((column) => (
              <td key={column.label} data-label={column.label} className={TABLE_CELL_CLASS}>
                {column.cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
