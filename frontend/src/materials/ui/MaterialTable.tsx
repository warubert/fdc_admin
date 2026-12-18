import Link from 'next/link'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { materialStatusLabel, type Material } from '../domain/material'
import { UNIT_LABELS } from '../domain/unit'
import { materialHref } from './materialsRoute'
import { MATERIAL_LINK_CLASS } from './materialsStyles'

export interface MaterialTableProps {
  items: readonly Material[]
}

/** Lista de materiais; nomes são sempre texto. Vira lista empilhada em telas estreitas. */
export function MaterialTable({ items }: MaterialTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {['Nome', 'Categoria', 'Unidade-base', 'Estado'].map((label) => (
            <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className={TABLE_ROW_CLASS}>
            <td data-label="Nome" className={TABLE_CELL_CLASS}>
              <Link href={materialHref(item.id)} className={MATERIAL_LINK_CLASS}>
                {item.name}
              </Link>
            </td>
            <td data-label="Categoria" className={TABLE_CELL_CLASS}>
              {item.categoryName}
            </td>
            <td data-label="Unidade-base" className={TABLE_CELL_CLASS}>
              {UNIT_LABELS[item.baseUnit]}
            </td>
            <td data-label="Estado" className={TABLE_CELL_CLASS}>
              {materialStatusLabel(item.status)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
