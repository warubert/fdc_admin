import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'
import {
  canArchiveVariant,
  canEditVariant,
  variantStatusLabel,
  type Variant,
} from '../domain/variant'
import {
  TABLE_ACTION_BUTTON_CLASS,
  MESSAGE_LINK_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_HEADER_NOWRAP_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from './catalogStyles'
import { ToneSwatch } from './ToneSwatch'
import { variantCostHref, variantPhotosHref } from './variantRoutes'
import { VariantPriceCell } from './VariantPriceCell'

export interface VariantTableProps {
  items: readonly Variant[]
  canWrite: boolean
  /** Célula "Estoque" (`<td data-label="Estoque">`), depois de "Preço"; sem ela não há coluna. */
  renderStock?: (variant: Variant) => ReactNode
  onEdit: (variant: Variant) => void
  onArchive: (variant: Variant) => void
}

/** Variantes do produto; nome, SKU e opções são sempre texto. Ações só em variantes ativas. */
export function VariantTable({
  items,
  canWrite,
  renderStock,
  onEdit,
  onArchive,
}: VariantTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Nome
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            SKU
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Opções
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Preço
          </th>
          {renderStock && (
            <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
              Estoque
            </th>
          )}
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Detalhes
          </th>
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Estado
          </th>
          {canWrite && (
            <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => {
          return (
            <tr key={item.id} className={TABLE_ROW_CLASS}>
              <td data-label="Nome" className={TABLE_CELL_CLASS}>
                {item.name}
              </td>
              <td data-label="SKU" className={TABLE_MONO_CELL_CLASS}>
                {item.sku}
              </td>
              <td data-label="Opções" className={TABLE_CELL_CLASS}>
                {item.options.length === 0 && 'Sem opções'}
                {item.options.map(({ name, value, color }, index) => (
                  <Fragment key={name}>
                    {index > 0 && ' · '}
                    <span>
                      {color && (
                        <span className="mr-1.5 inline-flex align-middle">
                          <ToneSwatch tone={color} />
                        </span>
                      )}
                      {`${name}: ${value}`}
                    </span>
                  </Fragment>
                ))}
              </td>
              <VariantPriceCell variant={item} />
              {renderStock?.(item)}
              <td data-label="Detalhes" className={TABLE_CELL_CLASS}>
                <span className="flex flex-wrap gap-x-3 gap-y-1">
                  <Link
                    href={variantCostHref(item.productId, item.id)}
                    className={MESSAGE_LINK_CLASS}
                    aria-label={`Custos de ${item.sku}`}
                  >
                    Custos
                  </Link>
                  <Link
                    href={variantPhotosHref(item.productId, item.id)}
                    className={MESSAGE_LINK_CLASS}
                    aria-label={`Fotos de ${item.sku}`}
                  >
                    Fotos
                  </Link>
                </span>
              </td>
              <td data-label="Estado" className={TABLE_CELL_CLASS}>
                {variantStatusLabel(item.status)}
              </td>
              {canWrite && (
                <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                  {canEditVariant(item) && (
                    <button
                      type="button"
                      className={TABLE_ACTION_BUTTON_CLASS}
                      aria-label={`Editar ${item.sku}`}
                      onClick={() => onEdit(item)}
                    >
                      Editar
                    </button>
                  )}
                  {canArchiveVariant(item) && (
                    <button
                      type="button"
                      className={TABLE_ACTION_BUTTON_CLASS}
                      aria-label={`Arquivar ${item.sku}`}
                      onClick={() => onArchive(item)}
                    >
                      Arquivar
                    </button>
                  )}
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
