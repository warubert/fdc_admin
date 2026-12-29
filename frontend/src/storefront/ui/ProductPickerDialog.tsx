'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { Dialog } from '../../shared/ui/Dialog'
import { errorText } from '../../shared/ui/errorText'
import { LoadFailure, Loading } from '../../shared/ui/ScreenStates'
import {
  buttonClass,
  dialogActionsClass,
  dialogTextClass,
  fieldHintClass,
  formErrorClass,
} from '../../shared/ui/styles'
import { useLoad } from '../../shared/ui/useLoad'
import { listPublishedForPicker } from '../application/pickerThunks'
import { PUBLISHED_PAGE_SIZE, type StorefrontError } from '../domain/publication'
import type { PublishedPage } from '../application/ports'

export interface ProductPickerDialogProps {
  included: readonly string[]
  /** Um por vez (coleção). Resolve a mensagem de recusa, ou `null`. */
  onAdd?: (productId: string) => Promise<string | null>
  /** Seleção múltipla (destaques), até `max` produtos além dos incluídos. */
  max?: number
  onConfirm?: (productIds: string[]) => void
  onClose: () => void
}

/** Escolha entre os produtos publicados na vitrine, 25 por página. */
export function ProductPickerDialog({
  included,
  onAdd,
  max = 0,
  onConfirm,
  onClose,
}: ProductPickerDialogProps) {
  const dispatch = useAppDispatch()
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<PublishedPage | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const switching = useAppSelector((state) => state.identity.tenantSwitch.status === 'switching')
  const listRef = useRef<HTMLUListElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  // "Acrescentar" que recebeu o clique: o botão some quando o produto passa a ser incluído, e sem
  // foco dentro do diálogo o Esc e o Tab deixariam de funcionar. Aplicado depois da renderização.
  const focusAfter = useRef<{ productId: string; index: number } | null>(null)

  const load = useCallback(async () => {
    const outcome = await dispatch(listPublishedForPicker({ page }))
    if (listPublishedForPicker.fulfilled.match(outcome)) setResult(outcome.payload)
    return outcome
  }, [dispatch, page])
  const { loading, error, reload } = useLoad<StorefrontError>(load)

  const items = !loading && !error ? (result?.items ?? []) : []

  const addButtons = () => [
    ...(listRef.current?.querySelectorAll<HTMLButtonElement>('button[data-product-id]') ?? []),
  ]

  async function add(productId: string) {
    if (!onAdd || adding) return
    const index = addButtons().findIndex((button) => button.dataset.productId === productId)
    setAdding(true)
    setMessage(null)
    const refusal = await onAdd(productId)
    focusAfter.current = { productId, index }
    setMessage(refusal)
    setAdding(false)
  }

  useEffect(() => {
    const target = focusAfter.current
    if (target === null || adding) return
    focusAfter.current = null
    const buttons = addButtons()
    const same = buttons.find((button) => button.dataset.productId === target.productId)
    // Sem o botão (produto incluído), o seguinte ocupa a mesma posição.
    ;(same ?? buttons[target.index] ?? buttons[0] ?? closeRef.current)?.focus()
  })

  return (
    <Dialog title="Escolher produtos" size="lg" onRequestClose={onClose}>
      {loading && <Loading text="Carregando produtos…" />}
      {error && <LoadFailure message={errorText(error)} onRetry={reload} />}
      {!loading && !error && result?.total === 0 && (
        <p className={dialogTextClass}>
          Nenhum produto publicado. Publique produtos na aba Produtos publicados.
        </p>
      )}
      {message && (
        <p className={formErrorClass} role="alert">
          {message}
        </p>
      )}
      <ul ref={listRef} className="flex flex-col gap-2">
        {items.map((item) => {
          const already = included.includes(item.productId)
          const checked = selected.includes(item.productId)
          return (
            <li
              key={item.productId}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 text-sm"
            >
              {onConfirm && !already ? (
                <label className="flex items-center gap-2 wrap-anywhere">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && selected.length >= max}
                    onChange={() =>
                      setSelected((ids) =>
                        checked
                          ? ids.filter((id) => id !== item.productId)
                          : [...ids, item.productId],
                      )
                    }
                  />
                  {item.name}
                </label>
              ) : (
                <span className="wrap-anywhere">{item.name}</span>
              )}
              {!item.visible && <span className={fieldHintClass}>Não aparece na loja</span>}
              {already && <span className={fieldHintClass}>Já incluído</span>}
              {onAdd && !already && (
                <button
                  type="button"
                  className={buttonClass({ size: 'sm' })}
                  disabled={adding || switching}
                  aria-label={`Acrescentar ${item.name}`}
                  data-product-id={item.productId}
                  onClick={() => void add(item.productId)}
                >
                  Acrescentar
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {result !== null && result.total > PUBLISHED_PAGE_SIZE && (
        <ListPagination
          label="Paginação dos produtos"
          page={page}
          itemCount={page * PUBLISHED_PAGE_SIZE < result.total ? PUBLISHED_PAGE_SIZE : 0}
          pageSize={PUBLISHED_PAGE_SIZE}
          loading={loading}
          onNavigate={setPage}
        />
      )}
      <div className={dialogActionsClass}>
        <button ref={closeRef} type="button" className={buttonClass()} onClick={onClose}>
          {onConfirm ? 'Cancelar' : 'Fechar'}
        </button>
        {onConfirm && (
          <button
            type="button"
            className={buttonClass({ variant: 'primary' })}
            disabled={selected.length === 0}
            onClick={() => onConfirm(selected)}
          >
            Confirmar
          </button>
        )}
      </div>
    </Dialog>
  )
}
