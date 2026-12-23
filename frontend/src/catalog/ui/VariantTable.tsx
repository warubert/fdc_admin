import type { ReactNode } from 'react'
import {
  canArchiveVariant,
  canEditVariant,
  formatVariantOptions,
  variantStatusLabel,
  type Variant,
} from '../domain/variant'
import {
  TABLE_ACTION_BUTTON_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_HEADER_NOWRAP_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from './catalogStyles'

/** Ação de preço da linha: o rótulo ("Definir preço" ou "Alterar preço") e o clique. */
export interface PriceAction {
  label: 'Definir preço' | 'Alterar preço'
  onClick: () => void
}

export interface VariantTableProps {
  items: readonly Variant[]
  canWrite: boolean
  /** Célula "Preço" da variante (`<td data-label="Preço">`), entre "Opções" e "Estado". */
  renderPrice: (variant: Variant) => ReactNode
  /** Célula "Estoque" (`<td data-label="Estoque">`), entre "Preço" e "Estado"; sem ela não há coluna. */
  renderStock?: (variant: Variant) => ReactNode
  /**
   * Célula "Ficha técnica" (`<td data-label="Ficha técnica">`), depois de "Estoque" e antes de
   * "Estado"; sem ela não há coluna.
   */
  renderSpecification?: (variant: Variant) => ReactNode
  /**
   * Célula "Custo" (`<td data-label="Custo">`), depois de "Ficha técnica" e antes de "Estado"; sem
   * ela não há coluna.
   */
  renderCost?: (variant: Variant) => ReactNode
  /**
   * Célula "Produção" (`<td data-label="Produção">`), depois de "Custo" e antes de "Estado"; sem
   * ela não há coluna.
   */
  renderProduction?: (variant: Variant) => ReactNode
  /** Ação de preço da linha, ou `null` quando não cabe (arquivada, sem situação, etc.). */
  priceAction?: (variant: Variant) => PriceAction | null
  onEdit: (variant: Variant) => void
  onArchive: (variant: Variant) => void
}

/** Variantes do produto; SKU e opções são sempre texto. Ações só em variantes ativas. */
export function VariantTable({
  items,
  canWrite,
  renderPrice,
  renderStock,
  renderSpecification,
  renderCost,
  renderProduction,
  priceAction,
  onEdit,
  onArchive,
}: VariantTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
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
          {renderSpecification && (
            <th scope="col" className={TABLE_HEADER_CLASS}>
              Ficha técnica
            </th>
          )}
          {renderCost && (
            <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
              Custo
            </th>
          )}
          {renderProduction && (
            <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
              Produção
            </th>
          )}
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
          const action = priceAction?.(item)
          return (
            <tr key={item.id} className={TABLE_ROW_CLASS}>
              <td data-label="SKU" className={TABLE_MONO_CELL_CLASS}>
                {item.sku}
              </td>
              <td data-label="Opções" className={TABLE_CELL_CLASS}>
                {item.options.length > 0 ? formatVariantOptions(item.options) : 'Sem opções'}
              </td>
              {renderPrice(item)}
              {renderStock?.(item)}
              {renderSpecification?.(item)}
              {renderCost?.(item)}
              {renderProduction?.(item)}
              <td data-label="Estado" className={TABLE_CELL_CLASS}>
                {variantStatusLabel(item.status)}
              </td>
              {canWrite && (
                <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                  {action && (
                    <button
                      type="button"
                      className={TABLE_ACTION_BUTTON_CLASS}
                      aria-label={`${action.label} de ${item.sku}`}
                      onClick={action.onClick}
                    >
                      {action.label}
                    </button>
                  )}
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
