'use client'

import { Trash2 } from 'lucide-react'
import { useId, useRef, useState, type ChangeEvent } from 'react'
import { SECTION_TITLE_CLASS } from '../../catalog/ui/catalogStyles'
import type { CatalogError } from '../../catalog/domain/category'
import { photoFileError, PHOTO_TYPES } from '../../catalog/domain/variantPhoto'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldHintClass,
  formErrorClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppStore } from '../../store/hooks'
import { removeEntityPhoto, uploadEntityPhoto } from '../application/entityPhotoThunks'
import type { EntityPhoto, PhotoOwner } from '../domain/entityPhoto'
import {
  ENTITY_PHOTO_EMPTY,
  ENTITY_PHOTO_FAILED,
  ENTITY_PHOTO_HINT,
  ENTITY_PHOTO_LOADING,
  ENTITY_PHOTO_SUCCESS,
  entityPhotoRemoveMessage,
  entityPhotoUploadMessage,
  PHOTO_FILE_ERRORS,
  photoAltText,
} from './entityPhotoMessages'
import { useEntityPhotoUrl } from './useEntityPhotoUrl'

export interface EntityPhotoSectionProps {
  owner: PhotoOwner
  id: string
  /** Nome do produto ou material, para o texto alternativo. */
  name: string
  photo: EntityPhoto | null
  canWrite: boolean
  /** Aviso de sucesso na região de status da página. */
  onStatus: (text: string) => void
  /** Após uma falha, recarrega o produto ou material para conferir o estado real. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

type Outcome = { meta: { requestStatus: string; discarded?: boolean }; payload?: unknown }

/** Foto opcional e única do produto ou do material: exibição, envio, troca e remoção. */
export function EntityPhotoSection({
  owner,
  id,
  name,
  photo,
  canWrite,
  onStatus,
  onRefresh,
  returnFocusFallback,
}: EntityPhotoSectionProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const image = useEntityPhotoUrl(owner, id, photo)
  const [busy, setBusy] = useState(false)
  const [alert, setAlert] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const busyRef = useRef(false)
  const inputId = useId()
  const titleId = useId()

  /** Uma mutação por vez; erro de sessão encerrada ou descarte não mostra mensagem. */
  async function mutate(
    run: () => Promise<Outcome>,
    message: (error: CatalogError) => string,
    success: string,
  ) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setAlert(null)
    onStatus('')
    const result = await run()
    busyRef.current = false
    setBusy(false)
    if (result.meta.requestStatus === 'fulfilled') {
      onStatus(success)
      return
    }
    if (result.meta.discarded) return
    const error = (result.payload as CatalogError | undefined) ?? { kind: 'unexpected' }
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    setAlert(message(error))
    onRefresh()
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const error = photoFileError(file)
    if (error) {
      onStatus('')
      setAlert(PHOTO_FILE_ERRORS[error])
      return
    }
    void mutate(
      () => dispatch(uploadEntityPhoto({ owner, id, file })),
      (failure) => entityPhotoUploadMessage(failure, owner),
      ENTITY_PHOTO_SUCCESS.uploaded,
    )
  }

  async function confirmRemove() {
    await mutate(
      () => dispatch(removeEntityPhoto({ owner, id })),
      entityPhotoRemoveMessage,
      ENTITY_PHOTO_SUCCESS.removed,
    )
    setConfirming(false)
  }

  return (
    <section aria-labelledby={titleId} className="mt-8 flex flex-col gap-4">
      <h2 id={titleId} className={SECTION_TITLE_CLASS}>
        Foto
      </h2>
      <div className="flex flex-wrap items-end gap-6">
        <div
          className="grid size-40 place-items-center overflow-hidden rounded-md border border-line bg-canvas"
          aria-busy={image.status === 'loading'}
        >
          {image.status === 'ready' && (
            // Object URL de conteúdo autenticado: o otimizador de imagens do Next não se aplica.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image.url} alt={photoAltText(name)} className="size-full object-cover" />
          )}
          {image.status === 'loading' && (
            <p className="text-xs text-ink-soft">{ENTITY_PHOTO_LOADING}</p>
          )}
          {image.status === 'failed' && (
            <p className="p-2 text-center text-xs text-danger-ink">{ENTITY_PHOTO_FAILED}</p>
          )}
          {image.status === 'none' && <p className="text-xs text-ink-soft">{ENTITY_PHOTO_EMPTY}</p>}
        </div>
        {canWrite && (
          <div className="flex max-w-full min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={inputId} className={labelClass}>
                {photo ? 'Trocar foto' : 'Enviar foto'}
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
                {ENTITY_PHOTO_HINT}
              </p>
            </div>
            {photo && (
              <div>
                <button
                  type="button"
                  className={buttonClass({ variant: 'danger', size: 'sm' })}
                  disabled={busy}
                  onClick={() => {
                    setAlert(null)
                    setConfirming(true)
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Remover foto
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {alert && (
        <p className={formErrorClass} role="alert">
          {alert}
        </p>
      )}
      {confirming && (
        <Dialog
          title="Remover foto?"
          description="A foto é apagada. Você pode enviar outra depois."
          onRequestClose={() => {
            if (!busyRef.current) setConfirming(false)
          }}
          returnFocusFallback={returnFocusFallback}
        >
          <div className={dialogActionsClass}>
            <button
              type="button"
              className={buttonClass()}
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={buttonClass({ variant: 'danger' })}
              disabled={busy}
              onClick={() => void confirmRemove()}
            >
              Remover
            </button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
