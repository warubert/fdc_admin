import { formatBrl } from '../domain/money'
import { priceSource, type Variant } from '../domain/variant'
import { TABLE_CELL_CLASS } from './catalogStyles'
import { PRICE_FROM_PRODUCT, PRICE_MISSING } from './priceMessages'

/**
 * Célula "Preço" da variante: o preço de venda calculado pelo servidor (`effective_price`), com a
 * indicação de quando ele vem do produto. O cliente não calcula preço.
 */
export function VariantPriceCell({ variant }: { variant: Variant }) {
  const source = priceSource(variant)
  return (
    <td data-label="Preço" className={TABLE_CELL_CLASS}>
      {source === 'none' || variant.effectivePrice === null ? (
        PRICE_MISSING
      ) : (
        <span className="flex flex-col">
          <span className="tabular-nums">{formatBrl(variant.effectivePrice)}</span>
          {source === 'product' && (
            <span className="text-xs text-ink-soft">{PRICE_FROM_PRODUCT}</span>
          )}
        </span>
      )}
    </td>
  )
}
