'use client'

import { ArrowLeft, ArrowRight, Star, Trash2 } from 'lucide-react'
import Link from 'next/link'
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type RefObject,
} from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  eyebrowClass,
  fieldHintClass,
  formErrorClass,
  labelClass,
  pageTitleClass,
  textLinkClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import {
  loadPhotoUrl,
  loadVariantPhotos,
  releasePhotoUrls,
  removeVariantPhoto,
  reorderVariantPhotos,
  uploadVariantPhoto,
} from '../application/variantPhotoThunks'
import type { CatalogError } from '../domain/category'
import { variantStatusLabel } from '../domain/variant'
import {
  canAddPhoto,
  makeMainPhoto,
  movePhoto,
  photoFileError,
  PHOTO_TYPES,
  type VariantPhoto,
} from '../domain/variantPhoto'
import { selectCanReadProducts, selectCanWriteProducts } from '../state/productSelectors'
import {
  CATALOG_MESSAGE_CLASS,
  CATALOG_STATUS_CLASS,
  STATUS_BADGE_CLASS,
  TABLE_ACTION_BUTTON_CLASS,
} from './catalogStyles'
import {
  PHOTO_FAILED,
  PHOTO_FILE_ERRORS,
  PHOTO_HINT,
  PHOTO_LIMIT,
  PHOTO_LOADING,
  PHOTO_SUCCESS,
  photoAlt,
  photoChangeMessage,
  photoCount,
  PHOTOS_EMPTY,
  PHOTOS_LOADING,
  photoUploadMessage,
} from './photoMessages'
import { productErrorMessage, queryMessage } from './productMessages'
import { productHref } from './productsRoute'
import { useLeaveAfterTenantSwitch, useVariantPage } from './useVariantPage'
import { VARIANT_UNAVAILABLE_TITLE } from '../../inventory/ui/stockMessages'

/** Galeria de fotos da variante (`/produtos/{id}/variantes/{vid}/fotos`). */
export function VariantPhotosScreen() {
  const canRead = useAppSelector(selectCanReadProducts)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <VariantPhotosContent leftRef={leftRef} />
}

type PhotosState =
  | { status: 'loading' }
  | { status: 'ready'; photos: VariantPhoto[] }
  | { status: 'failed'; error: CatalogError }

/** Object URL por foto (`'failed'` quando o download falhou). */
type Images = Record<string, string | 'failed'>

/**
 * Object URLs das fotos: cada URL criada é revogada ao remover a foto ou ao desmontar a página
 * (o que inclui a saída pela troca de loja). Uma URL que chega depois de desmontar é revogada na
 * hora.
 */
function usePhotoImages(variantId: string, photos: readonly VariantPhoto[] | null) {
  const dispatch = useAppDispatch()
  const [images, setImages] = useState<Images>({})
  const requested = useRef(new Set<string>())
  const created = useRef(new Map<string, string>())
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    const urls = created.current
    return () => {
      mounted.current = false
      dispatch(releasePhotoUrls([...urls.values()]))
      urls.clear()
    }
  }, [dispatch])

  useEffect(() => {
    if (!photos) return
    const current = new Set(photos.map((photo) => photo.id))
    // Fotos que saíram da galeria: revoga as URLs delas.
    const gone = [...created.current.keys()].filter((id) => !current.has(id))
    if (gone.length > 0) {
      dispatch(releasePhotoUrls(gone.map((id) => created.current.get(id) as string)))
      for (const id of gone) {
        created.current.delete(id)
        requested.current.delete(id)
      }
      setImages((previous) => {
        const next = { ...previous }
        for (const id of gone) delete next[id]
        return next
      })
    }
    for (const photo of photos) {
      if (requested.current.has(photo.id)) continue
      requested.current.add(photo.id)
      void dispatch(loadPhotoUrl({ variantId, photoId: photo.id })).then((result) => {
        if (loadPhotoUrl.fulfilled.match(result)) {
          if (!mounted.current) {
            dispatch(releasePhotoUrls([result.payload]))
            return
          }
          created.current.set(photo.id, result.payload)
          setImages((previous) => ({ ...previous, [photo.id]: result.payload }))
        } else if (!result.meta.discarded && mounted.current) {
          setImages((previous) => ({ ...previous, [photo.id]: 'failed' }))
        }
      })
    }
  }, [photos, variantId, dispatch])

  return images
}

function VariantPhotosContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const page = useVariantPage(leftRef)
  const { productId, variantId, blocked, product, variant, backHref } = page
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const canWrite = useAppSelector(selectCanWriteProducts)
  const [state, setState] = useState<PhotosState>({ status: 'loading' })
  const [reloads, setReloads] = useState(0)
  const [status, setStatus] = useState('')
  const [alert, setAlert] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<VariantPhoto | null>(null)
  const busyRef = useRef(false)
  const inputId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)

  const reload = useCallback(() => setReloads((count) => count + 1), [])
  const found = variant !== null
  useEffect(() => {
    if (!found || blocked || leftRef.current) return
    let active = true
    void dispatch(loadVariantPhotos({ variantId })).then((result) => {
      if (!active) return
      if (loadVariantPhotos.fulfilled.match(result)) {
        setState({ status: 'ready', photos: result.payload })
      } else if (!result.meta.discarded) {
        setState({ status: 'failed', error: result.payload ?? { kind: 'unexpected' } })
      }
    })
    return () => {
      active = false
    }
  }, [found, blocked, dispatch, variantId, reloads, leftRef])

  const photos = state.status === 'ready' ? state.photos : null
  const images = usePhotoImages(variantId, photos)

  /** Executa uma mutação por vez; erro de sessão encerrada não mostra mensagem. */
  async function mutate<T>(
    run: () => Promise<{ ok: true; value: T } | { ok: false; error: CatalogError | null }>,
    onError: (error: CatalogError) => { text: string; uncertain: boolean },
    success: string,
  ) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setAlert(null)
    setStatus('')
    const outcome = await run()
    busyRef.current = false
    setBusy(false)
    if (outcome.ok) {
      setStatus(success)
      reload()
      return
    }
    if (!outcome.error) return
    if (outcome.error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    setAlert(onError(outcome.error).text)
    reload()
  }

  function settled<
    R extends { meta: { requestStatus: string; discarded?: boolean }; payload?: unknown },
  >(result: R): { ok: true; value: null } | { ok: false; error: CatalogError | null } {
    if (result.meta.requestStatus === 'fulfilled') return { ok: true, value: null }
    if (result.meta.discarded) return { ok: false, error: null }
    return {
      ok: false,
      error: (result.payload as CatalogError | undefined) ?? { kind: 'unexpected' },
    }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const error = photoFileError(file)
    if (error) {
      setStatus('')
      setAlert(PHOTO_FILE_ERRORS[error])
      return
    }
    void mutate(
      async () => settled(await dispatch(uploadVariantPhoto({ variantId, file }))),
      photoUploadMessage,
      PHOTO_SUCCESS.uploaded,
    )
  }

  function reorder(photoIds: string[]) {
    void mutate(
      async () => settled(await dispatch(reorderVariantPhotos({ variantId, photoIds }))),
      (error) => photoChangeMessage(error, 'reorder'),
      PHOTO_SUCCESS.reordered,
    )
  }

  async function confirmRemove(photo: VariantPhoto) {
    await mutate(
      async () => settled(await dispatch(removeVariantPhoto({ variantId, photoId: photo.id }))),
      (error) => photoChangeMessage(error, 'remove'),
      PHOTO_SUCCESS.removed,
    )
    setRemoving(null)
  }

  const { gone, failure } = page
  let body = null
  if (gone) {
    body = (
      <div className="flex flex-col gap-4">
        <h1 tabIndex={-1} className={pageTitleClass}>
          {VARIANT_UNAVAILABLE_TITLE}
        </h1>
        <Link href={backHref} className={textLinkClass}>
          Voltar aos produtos
        </Link>
      </div>
    )
  } else if (failure) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{productErrorMessage('query', failure).text}</p>
        <button type="button" className={buttonClass()} onClick={page.reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (variant && product) {
    body = (
      <>
        <header className="flex flex-col gap-4 border-b border-line pb-6">
          <Link href={productHref(productId)} className={textLinkClass}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar ao produto
          </Link>
          <div className="flex min-w-0 flex-col gap-2">
            <p className={eyebrowClass}>FOTOS</p>
            <h1 ref={titleRef} tabIndex={-1} className={`${pageTitleClass} wrap-anywhere`}>
              {variant.sku}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="wrap-anywhere">
                {product.name} · {variant.name}
              </span>
              <span className={STATUS_BADGE_CLASS}>{variantStatusLabel(variant.status)}</span>
            </p>
          </div>
        </header>
        {state.status === 'loading' && (
          <p className={CATALOG_MESSAGE_CLASS} aria-busy="true">
            {PHOTOS_LOADING}
          </p>
        )}
        {state.status === 'failed' && (
          <div className={CATALOG_MESSAGE_CLASS}>
            <p role="alert">{queryMessage(state.error).text}</p>
            <button type="button" className={buttonClass()} onClick={reload}>
              Tentar novamente
            </button>
          </div>
        )}
        {photos && (
          <>
            <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
              <p className="text-sm text-ink-soft">{photoCount(photos.length)}</p>
              {canWrite &&
                (canAddPhoto(photos.length) ? (
                  <div className="flex max-w-full min-w-0 flex-col gap-1.5">
                    <label htmlFor={inputId} className={labelClass}>
                      Enviar foto
                    </label>
                    <input
                      id={inputId}
                      type="file"
                      accept={PHOTO_TYPES.join(',')}
                      disabled={busy}
                      aria-describedby={`${inputId}-ajuda`}
                      className="max-w-full text-sm text-ink-soft file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-md file:border file:border-line-strong file:bg-white file:px-4 file:text-sm file:font-bold file:text-brand disabled:cursor-not-allowed disabled:opacity-60"
                      onChange={handleFile}
                    />
                    <p id={`${inputId}-ajuda`} className={fieldHintClass}>
                      {PHOTO_HINT}
                    </p>
                  </div>
                ) : (
                  <p className={fieldHintClass}>{PHOTO_LIMIT}</p>
                ))}
            </div>
            {alert && (
              <p className={`mt-4 ${formErrorClass}`} role="alert">
                {alert}
              </p>
            )}
            {photos.length === 0 ? (
              <p className={CATALOG_MESSAGE_CLASS}>{PHOTOS_EMPTY}</p>
            ) : (
              <ol
                aria-label="Fotos da variante"
                aria-busy={busy}
                className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4"
              >
                {photos.map((photo, index) => (
                  <PhotoCard
                    key={photo.id}
                    photo={photo}
                    index={index}
                    total={photos.length}
                    sku={variant.sku}
                    image={images[photo.id]}
                    canWrite={canWrite}
                    busy={busy}
                    onMove={(step) => reorder(movePhoto(photos, photo.id, step))}
                    onMakeMain={() => reorder(makeMainPhoto(photos, photo.id))}
                    onRemove={() => setRemoving(photo)}
                  />
                ))}
              </ol>
            )}
          </>
        )}
        {removing && (
          <Dialog
            title="Remover foto?"
            description="A foto é apagada e as seguintes sobem uma posição."
            onRequestClose={() => {
              if (!busyRef.current) setRemoving(null)
            }}
            returnFocusFallback={() => titleRef.current}
          >
            <div className={dialogActionsClass}>
              <button
                type="button"
                className={buttonClass()}
                disabled={busy}
                onClick={() => setRemoving(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={buttonClass({ variant: 'danger' })}
                disabled={busy}
                onClick={() => void confirmRemove(removing)}
              >
                Remover
              </button>
            </div>
          </Dialog>
        )}
      </>
    )
  }

  const waiting = !gone && !failure && !(variant && product)
  return (
    <section>
      {body}
      <p
        className={status ? CATALOG_STATUS_CLASS : CATALOG_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status || (waiting ? 'Carregando…' : '')}
      </p>
    </section>
  )
}

function PhotoCard({
  photo,
  index,
  total,
  sku,
  image,
  canWrite,
  busy,
  onMove,
  onMakeMain,
  onRemove,
}: {
  photo: VariantPhoto
  index: number
  total: number
  sku: string
  image: string | 'failed' | undefined
  canWrite: boolean
  busy: boolean
  onMove: (step: -1 | 1) => void
  onMakeMain: () => void
  onRemove: () => void
}) {
  const number = index + 1
  return (
    <li className="flex flex-col gap-2 rounded-md border border-line bg-white p-2">
      <div className="grid aspect-square place-items-center overflow-hidden rounded bg-canvas">
        {image === undefined && (
          <p className="text-xs text-ink-soft" aria-busy="true">
            {PHOTO_LOADING}
          </p>
        )}
        {image === 'failed' && (
          <p className="p-2 text-center text-xs text-danger-ink">{PHOTO_FAILED}</p>
        )}
        {image !== undefined && image !== 'failed' && (
          // Object URL de conteúdo autenticado: o otimizador de imagens do Next não se aplica.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={photoAlt(index, sku)} className="size-full object-cover" />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {index === 0 && <span className={STATUS_BADGE_CLASS}>Principal</span>}
        {canWrite && (
          <>
            {index > 0 && (
              <button
                type="button"
                className={TABLE_ACTION_BUTTON_CLASS}
                aria-label={`Mover foto ${number} para antes`}
                disabled={busy}
                onClick={() => onMove(-1)}
              >
                <ArrowLeft size={16} aria-hidden="true" />
              </button>
            )}
            {index < total - 1 && (
              <button
                type="button"
                className={TABLE_ACTION_BUTTON_CLASS}
                aria-label={`Mover foto ${number} para depois`}
                disabled={busy}
                onClick={() => onMove(1)}
              >
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
            {index > 0 && (
              <button
                type="button"
                className={TABLE_ACTION_BUTTON_CLASS}
                aria-label={`Tornar foto ${number} principal`}
                disabled={busy}
                onClick={onMakeMain}
              >
                <Star size={16} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className={TABLE_ACTION_BUTTON_CLASS}
              aria-label={`Remover foto ${number}`}
              disabled={busy}
              onClick={onRemove}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      <span className="sr-only">{photo.contentType}</span>
    </li>
  )
}
