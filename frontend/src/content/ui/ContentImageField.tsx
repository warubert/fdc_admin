'use client'

import { useId, useRef, useState, type ChangeEvent } from 'react'
import { checkImageFile, IMAGE_TYPES } from '../../shared/domain/imageFile'
import type { ReasonMessages } from '../../shared/ui/errorText'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import type { ImageSource } from '../application/imageThunks'
import type { ContentError } from '../domain/contentError'
import type { ContentImage } from '../domain/publication'
import { ConfirmActionDialog } from './ConfirmActionDialog'
import { contentErrorText, IMAGE_SIZE_MESSAGE, IMAGE_TYPE_MESSAGE } from './contentMessages'
import { ACTIONS_CLASS, BLOCK_CLASS, SECTION_TITLE_CLASS } from './contentStyles'
import { useContentImageUrl } from './useContentImageUrl'

export interface ContentImageFieldProps {
  title: string
  alt: string
  source: ImageSource
  /** Imagem do rascunho. */
  image: ContentImage | null
  canManage: boolean
  /** Explica por que o envio ainda não está disponível. */
  unavailable?: string
  reasons?: ReasonMessages
  /** Resolvem o erro, ou `null` em sucesso (ou descarte). */
  onUpload: (file: File) => Promise<ContentError | null>
  onRemove: () => Promise<ContentError | null>
}

export function ContentImageField({
  title,
  alt,
  source,
  image,
  canManage,
  unavailable,
  reasons,
  onUpload,
  onRemove,
}: ContentImageFieldProps) {
  const inputId = useId()
  const preview = useContentImageUrl(source, image)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  const running = useRef(false)

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || running.current) return
    const check = checkImageFile(file)
    if (check !== 'ok') {
      setMessage(check === 'too_large' ? IMAGE_SIZE_MESSAGE : IMAGE_TYPE_MESSAGE)
      return
    }
    running.current = true
    setBusy(true)
    setMessage(null)
    const error = await onUpload(file)
    running.current = false
    setBusy(false)
    if (error) setMessage(contentErrorText(error, reasons))
  }

  return (
    <section className={BLOCK_CLASS} aria-label={title}>
      <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
      {preview.status === 'ready' && (
        // Object URL local: o `next/image` não se aplica.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview.url}
          alt={alt}
          className="max-h-60 max-w-full self-start object-contain"
        />
      )}
      <p className={fieldHintClass} role="status">
        {preview.status === 'loading' ? 'Carregando imagem…' : ''}
        {preview.status === 'failed' ? 'Não foi possível carregar a imagem.' : ''}
        {preview.status === 'none' ? 'Sem imagem.' : ''}
        {busy ? ' Enviando…' : ''}
      </p>
      {message && (
        <p className={formErrorClass} role="alert">
          {message}
        </p>
      )}
      {canManage && unavailable && <p className={fieldHintClass}>{unavailable}</p>}
      {canManage && !unavailable && (
        <div className={ACTIONS_CLASS}>
          <label htmlFor={inputId} className={`${buttonClass()} focus-within:outline-2`}>
            {image ? 'Trocar imagem' : 'Enviar imagem'}
            <input
              id={inputId}
              type="file"
              className="sr-only"
              accept={IMAGE_TYPES.join(',')}
              disabled={busy}
              onChange={(event) => void choose(event)}
            />
          </label>
          {image && (
            <button
              type="button"
              className={buttonClass()}
              disabled={busy}
              onClick={() => setRemoving(true)}
            >
              Remover imagem
            </button>
          )}
        </div>
      )}
      {removing && (
        <ConfirmActionDialog
          title="Remover imagem?"
          description="A imagem sai do rascunho. O que está publicado só muda na próxima publicação."
          confirmLabel="Remover"
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            const error = await onRemove()
            if (error) return contentErrorText(error, reasons)
            setMessage(null)
            setRemoving(false)
            return null
          }}
        />
      )}
    </section>
  )
}
