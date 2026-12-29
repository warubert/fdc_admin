'use client'

import { useState } from 'react'
import { fieldHintClass, buttonClass, formErrorClass } from '../../shared/ui/styles'
import { OrderActions } from '../../shared/ui/OrderActions'
import { SortableList } from '../../shared/ui/SortableList'
import { useAction } from '../../shared/ui/useAction'
import { useLocalOrder } from '../../shared/ui/useLocalOrder'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from '../../content/ui/contentStyles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  addCollectionProduct,
  removeCollectionProduct,
  reorderCollectionProducts,
} from '../application/collectionThunks'
import { canAddProduct, MAX_COLLECTION_PRODUCTS, type Collection } from '../domain/collection'
import type { StorefrontError } from '../domain/publication'
import { selectCanManageContent } from '../state/storefrontSelectors'
import { ProductPickerDialog } from './ProductPickerDialog'
import { COLLECTION_REASONS, storefrontText } from './storefrontContentMessages'
import { useProductNames } from './useProductNames'

export function CollectionProducts({ collection }: { collection: Collection }) {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageContent)
  const action = useAction<StorefrontError>()
  const order = useLocalOrder(collection.productIds)
  const productName = useProductNames(collection.productIds)
  const [picking, setPicking] = useState(false)
  const { id } = collection

  async function add(productId: string) {
    const result = await action.run(() => dispatch(addCollectionProduct({ id, productId })))
    if (result.ok || !result.error) return null
    action.clear()
    return storefrontText(result.error, COLLECTION_REASONS)
  }

  return (
    <section className={BLOCK_CLASS} aria-label="Produtos">
      <h2 className={SECTION_TITLE_CLASS}>
        Produtos ({collection.productIds.length} de {MAX_COLLECTION_PRODUCTS})
      </h2>
      {action.error && (
        <p className={formErrorClass} role="alert">
          {storefrontText(action.error, COLLECTION_REASONS, action.waiting)}
        </p>
      )}
      {collection.productIds.length === 0 && (
        <p className={fieldHintClass}>Nenhum produto na coleção.</p>
      )}
      <SortableList
        label="Produtos da coleção"
        disabled={!canManage || action.busy}
        onReorder={order.reorder}
        items={order.ids.map((productId) => {
          const { name, visible } = productName(productId)
          return {
            id: productId,
            label: name,
            content: (
              <>
                <span>{name}</span>
                {!visible && <span className={fieldHintClass}>Não aparece na loja</span>}
                {canManage && (
                  <button
                    type="button"
                    className={buttonClass({ size: 'sm' })}
                    disabled={action.blocked || order.dirty}
                    aria-label={`Remover ${name}`}
                    onClick={() =>
                      void action.run(() => dispatch(removeCollectionProduct({ id, productId })))
                    }
                  >
                    Remover
                  </button>
                )}
              </>
            ),
          }
        })}
      />
      {canManage && order.dirty && (
        <>
          <OrderActions
            busy={action.blocked}
            onSave={() =>
              void action.run(() =>
                dispatch(reorderCollectionProducts({ id, productIds: order.ids })),
              )
            }
            onDiscard={order.discard}
          />
          <p className={fieldHintClass}>
            Salve ou descarte a ordem antes de acrescentar ou remover produtos.
          </p>
        </>
      )}
      {canManage && (
        <button
          type="button"
          className={`${buttonClass()} self-start`}
          disabled={action.blocked || order.dirty || !canAddProduct(collection)}
          onClick={() => setPicking(true)}
        >
          Acrescentar produtos
        </button>
      )}
      {picking && (
        <ProductPickerDialog
          included={collection.productIds}
          onAdd={add}
          onClose={() => setPicking(false)}
        />
      )}
    </section>
  )
}
