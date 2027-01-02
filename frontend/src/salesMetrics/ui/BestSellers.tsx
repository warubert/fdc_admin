import Link from 'next/link'
import { PRODUCTS_PATH } from '../../catalog/domain/productPagination'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import type { TopProduct } from '../domain/salesMetrics'
import { MetricsSection } from './MetricsSection'
import {
  BAR_CLASS,
  BAR_TRACK_CLASS,
  HEADER_CLASS,
  MESSAGE_LINK_CLASS,
  METRICS_TABLE_WRAPPER_CLASS,
  NUMBER_CELL_CLASS,
  NUMBER_HEADER_CLASS,
  TABLE_CLASS,
  TEXT_CELL_CLASS,
} from './metricsStyles'

const TITLE = 'Peças mais vendidas'

/** Na ordem do servidor; a barra compara as unidades e é só desenho. */
export function BestSellers({
  products,
  canReadProducts,
}: {
  products: readonly TopProduct[]
  canReadProducts: boolean
}) {
  const showCosts = products.some(({ costs }) => costs !== null)
  const most = Math.max(1, ...products.map(({ units }) => units))
  return (
    <MetricsSection title={TITLE}>
      {products.length === 0 ? (
        <p className="text-sm text-ink-soft">Nenhuma peça vendida no período.</p>
      ) : (
        <div className={METRICS_TABLE_WRAPPER_CLASS}>
          <table className={TABLE_CLASS} aria-label={TITLE}>
            <thead>
              <tr>
                <th scope="col" className={HEADER_CLASS}>
                  Peça
                </th>
                <th scope="col" className={NUMBER_HEADER_CLASS}>
                  Unidades
                </th>
                <th scope="col" className={NUMBER_HEADER_CLASS}>
                  Valor
                </th>
                {showCosts && (
                  <th scope="col" className={NUMBER_HEADER_CLASS}>
                    Lucro
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                // Apagados são agrupados pelo nome: identificador e nome distinguem as linhas.
                <tr key={`${product.productId ?? ''}:${product.productName}`}>
                  <td className={`${TEXT_CELL_CLASS} w-full`}>
                    {product.productId !== null && canReadProducts ? (
                      <Link
                        href={`${PRODUCTS_PATH}/${product.productId}`}
                        className={MESSAGE_LINK_CLASS}
                      >
                        {product.productName}
                      </Link>
                    ) : (
                      product.productName
                    )}
                    <div className={`mt-1.5 ${BAR_TRACK_CLASS}`} aria-hidden="true">
                      <div
                        className={BAR_CLASS}
                        style={{ width: `${(product.units / most) * 100}%` }}
                      />
                    </div>
                  </td>
                  <td className={NUMBER_CELL_CLASS}>{product.units}</td>
                  <td className={NUMBER_CELL_CLASS}>{formatMoney(product.revenue)}</td>
                  {showCosts && (
                    <td className={NUMBER_CELL_CLASS}>
                      {product.costs?.profit ? formatMoney(product.costs.profit) : 'Sem custo'}
                      {!!product.costs?.profit && product.costs.unitsWithoutCost > 0 && (
                        <span className="block text-xs text-muted">
                          {`${product.costs.unitsWithoutCost} sem custo`}
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </MetricsSection>
  )
}
