'use client'

import { useState, type FormEvent } from 'react'
import { PLACEMENT_LABELS } from '../../content/domain/banner'
import { sameContent } from '../../content/domain/contentDiff'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Dialog } from '../../shared/ui/Dialog'
import { Field, SelectField } from '../../shared/ui/Field'
import { SortableList } from '../../shared/ui/SortableList'
import {
  buttonClass,
  dialogActionsClass,
  fieldErrorClass,
  fieldHintClass,
  formErrorClass,
} from '../../shared/ui/styles'
import type { CollectionSummary } from '../domain/collection'
import {
  BANNER_PLACEMENTS,
  emptySectionDraft,
  MAX_FEATURED_PRODUCTS,
  sectionDraftFrom,
  toSectionInput,
  validateSectionDraft,
  type BannerPlacement,
  type Section,
  type SectionDraft,
  type SectionErrors,
  type SectionInput,
  type SectionKind,
} from '../domain/homepage'
import { ProductPickerDialog } from './ProductPickerDialog'
import { useProductNames } from './useProductNames'

const KINDS: readonly { value: SectionKind; label: string }[] = [
  { value: 'hero_banners', label: 'Banners' },
  { value: 'featured_collection', label: 'Coleção em destaque' },
  { value: 'featured_products', label: 'Produtos em destaque' },
  { value: 'text', label: 'Texto' },
]

const PLACEMENTS = BANNER_PLACEMENTS.map((value) => ({ value, label: PLACEMENT_LABELS[value] }))

export interface SectionFormDialogProps {
  /** Ausente: nova seção. A edição mantém o tipo. */
  section?: Section
  collections: readonly CollectionSummary[]
  /** Resolve a mensagem de recusa, ou `null`. */
  onSave: (input: SectionInput) => Promise<string | null>
  onClose: () => void
}

export function SectionFormDialog({
  section,
  collections,
  onSave,
  onClose,
}: SectionFormDialogProps) {
  const [initial] = useState(() => (section ? sectionDraftFrom(section) : emptySectionDraft()))
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<SectionErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const confirmDiscard = useConfirmDiscard()
  const productName = useProductNames(draft.productIds)
  useUnsavedChanges(!sameContent(draft, initial))

  const set = <K extends keyof SectionDraft>(key: K, value: SectionDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))

  async function close() {
    if (!busy && (await confirmDiscard())) onClose()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = validateSectionDraft(draft)
    setErrors(found)
    setMessage(null)
    if (Object.keys(found).length > 0) return
    setBusy(true)
    const refusal = await onSave(toSectionInput(draft))
    setBusy(false)
    setMessage(refusal)
  }

  // O seletor substitui o formulário (um diálogo por vez); o rascunho continua aqui.
  if (picking) {
    return (
      <ProductPickerDialog
        included={draft.productIds}
        max={MAX_FEATURED_PRODUCTS - draft.productIds.length}
        onConfirm={(ids) => {
          set('productIds', [...draft.productIds, ...ids])
          setPicking(false)
        }}
        onClose={() => setPicking(false)}
      />
    )
  }

  return (
    <Dialog
      title={section ? 'Editar seção' : 'Acrescentar seção'}
      size="lg"
      onRequestClose={() => void close()}
    >
      <form className="flex flex-col gap-3" noValidate onSubmit={(event) => void submit(event)}>
        {!section && (
          <SelectField
            label="Tipo"
            value={draft.kind}
            options={KINDS}
            onChange={(value) => {
              setErrors({})
              set('kind', value as SectionKind)
            }}
          />
        )}
        {draft.kind === 'hero_banners' && (
          <SelectField
            label="Posição dos banners"
            value={draft.bannerPlacement}
            options={PLACEMENTS}
            onChange={(value) => set('bannerPlacement', value as BannerPlacement)}
          />
        )}
        {draft.kind === 'featured_collection' && (
          <SelectField
            label="Coleção"
            value={draft.collectionId}
            error={errors.collectionId}
            options={[
              { value: '', label: 'Escolha uma coleção' },
              ...collections.map((item) => ({ value: item.id, label: item.name })),
            ]}
            onChange={(value) => set('collectionId', value)}
          />
        )}
        {draft.kind !== 'hero_banners' && (
          <Field
            label="Título (opcional)"
            maxLength={120}
            value={draft.title}
            onChange={(value) => set('title', value)}
            error={errors.title}
          />
        )}
        {draft.kind === 'text' && (
          <Field
            label="Texto"
            multiline
            maxLength={20_000}
            value={draft.body}
            onChange={(value) => set('body', value)}
            error={errors.body}
          />
        )}
        {draft.kind === 'featured_products' && (
          <div className="flex flex-col gap-2">
            <p className={fieldHintClass}>
              Produtos ({draft.productIds.length} de {MAX_FEATURED_PRODUCTS})
            </p>
            <SortableList
              label="Produtos em destaque"
              onReorder={(ids) => set('productIds', ids)}
              items={draft.productIds.map((id) => {
                const { name, visible } = productName(id)
                return {
                  id,
                  label: name,
                  content: (
                    <>
                      <span>{name}</span>
                      {!visible && <span className={fieldHintClass}>Não aparece na loja</span>}
                      <button
                        type="button"
                        className={buttonClass({ size: 'sm' })}
                        aria-label={`Remover ${name}`}
                        onClick={() =>
                          set(
                            'productIds',
                            draft.productIds.filter((other) => other !== id),
                          )
                        }
                      >
                        Remover
                      </button>
                    </>
                  ),
                }
              })}
            />
            {errors.productIds && <p className={fieldErrorClass}>{errors.productIds}</p>}
            <button
              type="button"
              className={`${buttonClass()} self-start`}
              disabled={draft.productIds.length >= MAX_FEATURED_PRODUCTS}
              onClick={() => setPicking(true)}
            >
              Escolher produtos
            </button>
          </div>
        )}
        {message && (
          <p className={formErrorClass} role="alert">
            {message}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button
            type="button"
            className={buttonClass()}
            disabled={busy}
            onClick={() => void close()}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={busy}
            aria-busy={busy || undefined}
          >
            Salvar seção
          </button>
        </div>
      </form>
    </Dialog>
  )
}
