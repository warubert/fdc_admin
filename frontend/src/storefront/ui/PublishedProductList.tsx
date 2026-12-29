import Link from 'next/link'
import {
  MESSAGE_LINK_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_HEADER_NOWRAP_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { productStatusLabel } from '../../catalog/domain/product'
import { productHref } from '../../catalog/ui/productsRoute'
import { formatUnixDateTime } from '../../shared/domain/dateTime'
import type { PublishedProduct } from '../domain/publication'

/** Produtos publicados; vira lista empilhada em telas estreitas. */
export function PublishedProductList({ items }: { items: readonly PublishedProduct[] }) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Nome
          </th>
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Estado
          </th>
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Na loja
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Publicado em
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.productId} className={TABLE_ROW_CLASS}>
            <td data-label="Nome" className={TABLE_CELL_CLASS}>
              <Link href={productHref(item.productId)} className={MESSAGE_LINK_CLASS}>
                {item.name}
              </Link>
            </td>
            <td data-label="Estado" className={TABLE_CELL_CLASS}>
              {productStatusLabel(item.catalogStatus)}
            </td>
            <td data-label="Na loja" className={TABLE_CELL_CLASS}>
              {item.visible ? 'Visível' : 'Oculto'}
            </td>
            <td data-label="Publicado em" className={TABLE_CELL_CLASS}>
              {formatUnixDateTime(item.publishedAt)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
