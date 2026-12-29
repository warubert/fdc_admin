'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadProduct, loadProductCategories } from '../application/productThunks'
import { isProductId, type Product, type ProductTransition } from '../domain/product'
import { productListApplied, productNoticeShown } from '../state/productsSlice'
import {
  selectCanReadProducts,
  selectCanWriteProducts,
  selectCurrentProduct,
  selectProductCategories,
  selectProductListRequired,
  selectProductNotice,
  selectProductsBackHref,
} from '../state/productSelectors'
import { EntityPhotoSection } from '../../media/ui/EntityPhotoSection'
import { selectCanReadStorefront } from '../../storefront/state/storefrontSelectors'
import { ProductPublicationSection } from '../../storefront/ui/ProductPublicationSection'
import { CATALOG_MESSAGE_CLASS, CATALOG_STATUS_CLASS } from './catalogStyles'
import { ProductCategoriesDialog } from './ProductCategoriesDialog'
import { ProductCategoriesSection } from './ProductCategoriesSection'
import { ProductFormDialog, type ProductSaved } from './ProductFormDialog'
import { ProductHeader } from './ProductHeader'
import { ProductStatusDialog } from './ProductStatusDialog'
import { ProductVariantsSection } from './ProductVariantsSection'
import { PRODUCT_GONE, PRODUCT_SUCCESS, productErrorMessage } from './productMessages'
import { PRODUCTS_PATH } from './productsRoute'

/** Página própria do produto (`/produtos/{id}`; contracts/ui-routes.md). */
export function ProductDetailScreen() {
  const canRead = useAppSelector(selectCanReadProducts)
  if (!canRead) return <AccessDenied />
  return <ProductDetailContent />
}

type DialogState =
  | { kind: 'edit'; product: Product }
  | { kind: 'status'; product: Product; transition: ProductTransition }
  | { kind: 'categories' }
  | null

function ProductDetailContent() {
  const router = useRouter()
  const params = useParams<{ produtoId?: string | string[] }>()
  const productId = typeof params.produtoId === 'string' ? params.produtoId : ''
  const validId = isProductId(productId)
  const dispatch = useAppDispatch()
  const canWrite = useAppSelector(selectCanWriteProducts)
  const canReadStorefront = useAppSelector(selectCanReadStorefront)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectProductListRequired)
  const backHref = useAppSelector(selectProductsBackHref)
  const current = useAppSelector(selectCurrentProduct)
  const associated = useAppSelector(selectProductCategories)
  const notice = useAppSelector((state) => selectProductNotice(state, productId))
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [variantCreateRequest, setVariantCreateRequest] = useState(0)
  const [variantReloadRequest, setVariantReloadRequest] = useState(0)
  // "Produto criado." aparece uma única vez: o aviso, gravado pela criação na lista antes da
  // navegação, é lido ao abrir a página e limpo em seguida.
  const [status, setStatus] = useState<string>(() => (notice ? PRODUCT_SUCCESS.created : ''))

  // Saída para a lista após a troca de loja: o id aberto é da loja anterior e não é mais
  // consultado, mesmo antes de a navegação desmontar a página.
  const leftRef = useRef(false)

  // Após trocar de loja, a página do produto volta à lista da nova loja (research R3).
  useEffect(() => {
    if (switching || !listRequired) return
    leftRef.current = true
    router.replace(PRODUCTS_PATH)
    dispatch(productListApplied())
  }, [switching, listRequired, router, dispatch])

  const blocked = !validId || switching || listRequired

  const reloadProduct = useCallback(() => {
    void dispatch(loadProduct({ productId }))
  }, [dispatch, productId])

  useEffect(() => {
    if (!blocked && !leftRef.current) reloadProduct()
  }, [blocked, reloadProduct])

  useEffect(() => {
    if (notice) dispatch(productNoticeShown())
  }, [notice, dispatch])

  const reloadCategories = () => {
    void dispatch(loadProductCategories({ productId }))
  }
  const handleCategoriesSaved = () => {
    setDialog(null)
    setStatus(PRODUCT_SUCCESS.categories)
    reloadCategories()
  }
  const refreshWithCategories = () => {
    reloadProduct()
    reloadCategories()
  }

  const closeDialog = () => setDialog(null)
  const openDialog = (next: DialogState) => {
    setStatus('')
    setDialog(next)
  }
  const handleSaved = ({ kind }: ProductSaved) => {
    setDialog(null)
    setStatus(PRODUCT_SUCCESS[kind])
    reloadProduct()
    // O preço de venda das variantes sem preço próprio vem do produto e é calculado pelo servidor.
    setVariantReloadRequest((count) => count + 1)
  }
  const handleTransitionDone = (transition: ProductTransition) => {
    setDialog(null)
    setStatus(PRODUCT_SUCCESS[transition])
    reloadProduct()
  }
  const handleAddVariant = () => {
    setDialog(null)
    setVariantCreateRequest((count) => count + 1)
  }
  const handleUnavailable = () => {
    setDialog(null)
    setStatus('')
    reloadProduct()
  }

  const mine = current.productId === productId
  const product = mine ? current.product : null
  const failed = mine && current.status === 'failed'
  const gone = !validId || (failed && current.error?.kind === 'not_found')
  const loading = !gone && !failed && product === null

  // O produto exibido deixou de existir (404 após uma ação): o foco vai ao título da página.
  const shownRef = useRef(false)
  const unavailableTitleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (product) shownRef.current = true
    else if (gone && shownRef.current) {
      shownRef.current = false
      unavailableTitleRef.current?.focus()
    }
  }, [product, gone])

  // Região de status única da página: carregamento e avisos de sucesso.
  const statusRegion = (
    <p
      className={status ? CATALOG_STATUS_CLASS : CATALOG_MESSAGE_CLASS}
      role="status"
      aria-live="polite"
    >
      {status || (loading ? 'Carregando produto…' : '')}
    </p>
  )

  let body: ReactNode
  if (gone) {
    body = <ProductUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
  } else if (failed && current.error) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', current.error).text}</p>
        <button type="button" className={buttonClass()} onClick={reloadProduct}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (product) {
    body = (
      <>
        <ProductHeader
          product={product}
          canWrite={canWrite}
          backHref={backHref}
          onEdit={() => openDialog({ kind: 'edit', product })}
          onTransition={(transition) => openDialog({ kind: 'status', product, transition })}
          titleRef={titleRef}
        />
        {statusRegion}
        {canReadStorefront && (
          <ProductPublicationSection
            productId={product.id}
            productName={product.name}
            catalogStatus={product.status}
            onStatus={setStatus}
          />
        )}
        <EntityPhotoSection
          owner="product"
          id={product.id}
          name={product.name}
          photo={product.photo}
          canWrite={canWrite}
          onStatus={setStatus}
          onRefresh={reloadProduct}
          returnFocusFallback={() => titleRef.current}
        />
        <ProductVariantsSection
          productId={product.id}
          canWrite={canWrite}
          onStatus={setStatus}
          onProductChanged={reloadProduct}
          createRequest={variantCreateRequest}
          reloadRequest={variantReloadRequest}
        />
        <ProductCategoriesSection
          productId={product.id}
          canWrite={canWrite}
          onEdit={() => openDialog({ kind: 'categories' })}
        />
      </>
    )
  }

  return (
    <section>
      {body}
      {!product && statusRegion}
      {dialog?.kind === 'edit' && (
        <ProductFormDialog
          mode="edit"
          product={dialog.product}
          onClose={closeDialog}
          onSaved={handleSaved}
          onRefresh={reloadProduct}
          onUnavailable={handleUnavailable}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'status' && (
        <ProductStatusDialog
          product={dialog.product}
          transition={dialog.transition}
          onClose={closeDialog}
          onDone={handleTransitionDone}
          onUnavailable={handleUnavailable}
          onRefresh={reloadProduct}
          onAddVariant={handleAddVariant}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {product && dialog?.kind === 'categories' && (
        <ProductCategoriesDialog
          productId={product.id}
          associated={associated.items}
          onClose={closeDialog}
          onSaved={handleCategoriesSaved}
          onRefresh={refreshWithCategories}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}

/** Id inválido ou `404`: mensagem neutra, sem revelar outra loja. */
function ProductUnavailable({
  backHref,
  titleRef,
}: {
  backHref: string
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={eyebrowClass}>PRODUTO</p>
        <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
          Produto
        </h1>
      </div>
      <p className="text-sm text-ink-soft">{PRODUCT_GONE}</p>
      <Link href={backHref} className={textLinkClass}>
        Voltar aos produtos
      </Link>
    </div>
  )
}
