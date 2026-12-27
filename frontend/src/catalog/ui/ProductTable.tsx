import Link from 'next/link'
import { PhotoThumbnail } from '../../media/ui/PhotoThumbnail'
import { productStatusLabel, type Product } from '../domain/product'
import {
  MESSAGE_LINK_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_HEADER_NOWRAP_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_PHOTO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from './catalogStyles'
import { productHref } from './productsRoute'

export interface ProductTableProps {
  items: readonly Product[]
}

/** Lista de produtos; nomes e slugs são sempre texto. Vira lista empilhada em telas estreitas. */
export function ProductTable({ items }: ProductTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={TABLE_HEADER_NOWRAP_CLASS}>
            Foto
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Nome
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Slug
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Estado
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Variantes ativas
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className={TABLE_ROW_CLASS}>
            <td data-label="Foto" className={TABLE_PHOTO_CELL_CLASS}>
              <PhotoThumbnail owner="product" id={item.id} photo={item.photo} name={item.name} />
            </td>
            <td data-label="Nome" className={TABLE_CELL_CLASS}>
              <Link href={productHref(item.id)} className={MESSAGE_LINK_CLASS}>
                {item.name}
              </Link>
            </td>
            <td data-label="Slug" className={TABLE_MONO_CELL_CLASS}>
              {item.slug}
            </td>
            <td data-label="Estado" className={TABLE_CELL_CLASS}>
              {productStatusLabel(item.status)}
            </td>
            <td data-label="Variantes ativas" className={TABLE_CELL_CLASS}>
              {item.activeVariantCount}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
