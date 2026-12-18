'use client'

import { useCallback, useEffect } from 'react'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadProductCategories } from '../application/productThunks'
import { selectProductCategories } from '../state/productSelectors'
import { CATALOG_MESSAGE_CLASS, SECTION_TITLE_CLASS } from './catalogStyles'
import { productErrorMessage } from './productMessages'

export interface ProductCategoriesSectionProps {
  productId: string
  canWrite: boolean
  onEdit: () => void
}

/** Categorias associadas ao produto (FR-020a); a edição só com a leitura pronta. */
export function ProductCategoriesSection({
  productId,
  canWrite,
  onEdit,
}: ProductCategoriesSectionProps) {
  const dispatch = useAppDispatch()
  const categories = useAppSelector(selectProductCategories)

  const reload = useCallback(() => {
    void dispatch(loadProductCategories({ productId }))
  }, [dispatch, productId])

  useEffect(() => {
    reload()
  }, [reload])

  const mine = categories.productId === productId
  const ready = mine && categories.status === 'ready'
  const failed = mine && categories.status === 'failed'

  let content
  if (failed) {
    content = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">
          {productErrorMessage('query', categories.error ?? { kind: 'unexpected' }).text}
        </p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (!ready) {
    content = <p className={CATALOG_MESSAGE_CLASS}>Carregando categorias…</p>
  } else if (categories.items.length === 0) {
    content = <p className={CATALOG_MESSAGE_CLASS}>Nenhuma categoria associada.</p>
  } else {
    content = (
      <ul className="mt-4 flex flex-wrap gap-2">
        {categories.items.map((category) => (
          <li
            key={category.id}
            className="rounded-full border border-line px-3 py-1 text-sm wrap-anywhere"
          >
            {category.name}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="mt-8" aria-labelledby="categorias-titulo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="categorias-titulo" tabIndex={-1} className={SECTION_TITLE_CLASS}>
          Categorias
        </h2>
        {canWrite && ready && (
          <button type="button" className={buttonClass()} onClick={onEdit}>
            Editar categorias
          </button>
        )}
      </div>
      {content}
    </section>
  )
}
