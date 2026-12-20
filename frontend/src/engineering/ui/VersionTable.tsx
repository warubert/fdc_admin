import Link from 'next/link'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import type { SpecificationVersionSummary } from '../domain/specification'
import { VERSION_ORIGIN_LABELS, VERSION_STATUS_LABELS } from '../domain/specificationFormat'
import { ENGINEERING_BADGE_CLASS, ENGINEERING_LINK_CLASS } from './engineeringStyles'
import { versionHref } from './specificationRoute'

const HEADERS = [
  'Versão',
  'Estado',
  'Origem',
  'Observação',
  'Criada em',
  'Aprovada em',
  'Obsoleta em',
] as const

const instant = (iso: string | null) => (iso ? formatOccurredAt(iso) : '—')

export interface VersionTableProps {
  items: readonly SpecificationVersionSummary[]
  productId: string
  variantId: string
  /** Identificador da vigente (selo "Vigente"); `null` quando não há ou ainda não se sabe. */
  currentId: string | null
}

/** Lista de versões da variante; cada número é um link para a página da versão. */
export function VersionTable({ items, productId, variantId, currentId }: VersionTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {HEADERS.map((header) => (
            <th key={header} scope="col" className={TABLE_HEADER_CLASS}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className={TABLE_ROW_CLASS}>
            <td data-label="Versão" className={TABLE_CELL_CLASS}>
              <span className="flex flex-wrap items-center gap-2">
                <Link
                  href={versionHref(productId, variantId, item.id)}
                  className={ENGINEERING_LINK_CLASS}
                >
                  {item.versionNumber}
                </Link>
                {item.id === currentId && <span className={ENGINEERING_BADGE_CLASS}>Vigente</span>}
              </span>
            </td>
            <td data-label="Estado" className={TABLE_CELL_CLASS}>
              {VERSION_STATUS_LABELS[item.status]}
            </td>
            <td data-label="Origem" className={TABLE_CELL_CLASS}>
              {VERSION_ORIGIN_LABELS[item.origin]}
            </td>
            <td data-label="Observação" className={TABLE_CELL_CLASS}>
              {item.notes ?? '—'}
            </td>
            <td data-label="Criada em" className={TABLE_CELL_CLASS}>
              {instant(item.createdAt)}
            </td>
            <td data-label="Aprovada em" className={TABLE_CELL_CLASS}>
              {instant(item.approvedAt)}
            </td>
            <td data-label="Obsoleta em" className={TABLE_CELL_CLASS}>
              {instant(item.obsoletedAt)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
