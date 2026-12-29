import Link from 'next/link'
import { PRODUCTS_PATH } from '../../catalog/domain/productPagination'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import type { TopProduct } from '../domain/salesMetrics'
import { MetricsSection } from './MetricsSection'
import {
  HEADER_CLASS,
  MESSAGE_LINK_CLASS,
  METRICS_TABLE_WRAPPER_CLASS,
  NUMBER_CELL_CLASS,
  NUMBER_HEADER_CLASS,
  TABLE_CLASS,
  TEXT_CELL_CLASS,
} from './metricsStyles'

const TITLE = 'Produtos mais vendidos'

/** Na ordem do servidor. Produto apagado não tem identificador nem link. */
export function TopProductsTable({
  products,
  canReadProducts,
}: {
  products: readonly TopProduct[]
  canReadProducts: boolean
}) {
  return (
    <MetricsSection title={TITLE}>
      {products.length === 0 ? (
        <p className="text-sm text-ink-soft">Nenhum produto vendido no período.</p>
      ) : (
        <div className={METRICS_TABLE_WRAPPER_CLASS}>
          <table className={TABLE_CLASS} aria-label={TITLE}>
            <thead>
              <tr>
                <th scope="col" className={HEADER_CLASS}>
                  Produto
                </th>
                <th scope="col" className={NUMBER_HEADER_CLASS}>
                  Unidades
                </th>
                <th scope="col" className={NUMBER_HEADER_CLASS}>
                  Valor dos itens
                </th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                // Apagados são agrupados pelo nome: identificador e nome distinguem as linhas.
                <tr key={`${product.productId ?? ''}:${product.productName}`}>
                  <td className={TEXT_CELL_CLASS}>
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
                  </td>
                  <td className={NUMBER_CELL_CLASS}>{product.units}</td>
                  <td className={NUMBER_CELL_CLASS}>{formatMoney(product.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </MetricsSection>
  )
}
