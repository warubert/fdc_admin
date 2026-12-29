'use client'

import { useCallback, useState } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { OrderActions } from '../../shared/ui/OrderActions'
import { LoadFailure, Loading, ScreenHeader } from '../../shared/ui/ScreenStates'
import { SortableList } from '../../shared/ui/SortableList'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useAction, type ThunkOutcome } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import { useLocalOrder } from '../../shared/ui/useLocalOrder'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { ConfirmActionDialog } from '../../content/ui/ConfirmActionDialog'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from '../../content/ui/contentStyles'
import { PublicationPanel } from '../../content/ui/PublicationPanel'
import { PublishedBlock } from '../../content/ui/PublishedBlock'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  createSection,
  deleteSection,
  loadCollectionOptions,
  loadHomepage,
  publishHomepage,
  reorderSections,
  saveSection,
  unpublishHomepage,
} from '../application/homepageThunks'
import {
  hasUnpublishedHomepageChanges,
  MAX_SECTIONS,
  type Homepage,
  type Section,
  type SectionInput,
} from '../domain/homepage'
import type { StorefrontError } from '../domain/publication'
import {
  selectCanManageContent,
  selectCanReadStorefront,
  selectCollectionOptions,
  selectHomepage,
  selectStoreTimeZone,
} from '../state/storefrontSelectors'
import { SectionFormDialog } from './SectionFormDialog'
import { sectionSummary } from './SectionSummary'
import { HOMEPAGE_REASONS, storefrontText } from './storefrontContentMessages'
import { useProductNames } from './useProductNames'

const MISSING_REFERENCE = 'A coleção ou um dos produtos não existe mais. Atualize e tente de novo.'
const UNCONFIRMED =
  'Não foi possível confirmar a criação. Confira as seções antes de tentar de novo.'

/** `/vitrine/homepage`: composição em rascunho e a publicada. */
export function HomepageScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const load = useCallback(() => {
    // Os nomes das coleções chegam à parte e não seguram a tela.
    void dispatch(loadCollectionOptions())
    return dispatch(loadHomepage())
  }, [dispatch])
  const { loading, error, waiting, reload } = useLoad<StorefrontError>(load)
  const homepage = useAppSelector(selectHomepage).data

  return (
    <section>
      <ScreenHeader title="Homepage" />
      {loading && <Loading />}
      {error && (
        <LoadFailure
          message={storefrontText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !error && homepage && <Composition homepage={homepage} />}
    </section>
  )
}

type OpenDialog =
  | { kind: 'create' }
  | { kind: 'edit'; section: Section }
  | { kind: 'delete'; section: Section }
  | { kind: 'unpublish' }

const featuredIds = (sections: readonly Section[]): string[] => [
  ...new Set(
    sections.flatMap((section) => (section.kind === 'featured_products' ? section.productIds : [])),
  ),
]

function Composition({ homepage }: { homepage: Homepage }) {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageContent)
  const timeZone = useAppSelector(selectStoreTimeZone)
  const options = useAppSelector(selectCollectionOptions)
  const action = useAction<StorefrontError>()
  const order = useLocalOrder(homepage.draftSections.map((section) => section.id))
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const count = homepage.draftSections.length
  const full = count >= MAX_SECTIONS
  const summary = (section: Section) =>
    sectionSummary(section, options.items, options.status === 'ready')
  const byId = new Map(homepage.draftSections.map((section) => [section.id, section]))
  const productName = useProductNames(
    featuredIds([...homepage.draftSections, ...homepage.publishedSections]),
  )
  /** Nomes dos produtos destacados, também para quem só lê (FR-014). */
  const featured = (section: Section) =>
    section.kind !== 'featured_products' ? null : (
      <span className={`block basis-full ${fieldHintClass}`}>
        {section.productIds
          .map((id) => {
            const { name, visible } = productName(id)
            return visible ? name : `${name} (não aparece na loja)`
          })
          .join(', ')}
      </span>
    )

  const open = (next: OpenDialog) => {
    action.clear()
    setNotice(null)
    setDialog(next)
  }
  const close = () => {
    setDialog(null)
    action.clear()
  }

  async function inDialog(call: () => PromiseLike<ThunkOutcome>) {
    const result = await action.run(call)
    if (result.ok) {
      close()
      return null
    }
    return result.error ? storefrontText(result.error, HOMEPAGE_REASONS) : null
  }

  async function save(input: SectionInput) {
    const editing = dialog?.kind === 'edit' ? dialog.section.id : null
    const result = await action.run(() =>
      editing ? dispatch(saveSection({ id: editing, input })) : dispatch(createSection(input)),
    )
    if (result.ok) {
      close()
      return null
    }
    if (!result.error) return null
    if (!editing && isAmbiguous(result.error)) {
      close()
      setNotice(UNCONFIRMED)
      return null
    }
    action.clear()
    return result.error.kind === 'not_found' ? MISSING_REFERENCE : storefrontText(result.error)
  }

  const published =
    homepage.status === 'published' ? (
      <ol aria-label="Seções publicadas" className="flex flex-col gap-2 text-sm">
        {homepage.publishedSections.map((section) => (
          <li
            key={section.id}
            className="rounded-md border border-line bg-white px-3 py-2 wrap-anywhere"
          >
            {summary(section)}
            {featured(section)}
          </li>
        ))}
      </ol>
    ) : null

  return (
    <>
      <PublicationPanel
        status={homepage.status}
        timeZone={timeZone}
        canManage={canManage}
        publishedAt={homepage.trail.publishedAt}
        unpublishedAt={homepage.trail.unpublishedAt}
        unpublished={hasUnpublishedHomepageChanges(homepage)}
        alwaysPublishable
        busy={action.blocked}
        blockedReason={
          count === 0
            ? 'Acrescente ao menos uma seção antes de publicar.'
            : order.dirty
              ? 'Salve ou descarte a ordem antes de publicar.'
              : undefined
        }
        onPublish={() => {
          setNotice(null)
          void action.run(() => dispatch(publishHomepage()))
        }}
        onUnpublish={() => open({ kind: 'unpublish' })}
      />
      {dialog === null && (notice || action.error) && (
        <p className={`mt-3 ${formErrorClass}`} role="alert">
          {notice ?? storefrontText(action.error!, HOMEPAGE_REASONS, action.waiting)}
        </p>
      )}
      <section className={BLOCK_CLASS} aria-label="Rascunho">
        <h2 className={SECTION_TITLE_CLASS}>
          Rascunho ({count} de {MAX_SECTIONS} seções)
        </h2>
        {count === 0 && <p className={fieldHintClass}>Nenhuma seção no rascunho.</p>}
        <SortableList
          label="Seções do rascunho"
          disabled={!canManage || action.busy}
          onReorder={order.reorder}
          items={order.ids.flatMap((id) => {
            const section = byId.get(id)
            if (!section) return []
            const label = summary(section)
            return [
              {
                id,
                label,
                content: (
                  <>
                    <span>{label}</span>
                    {canManage && (
                      <span className="flex gap-2">
                        <button
                          type="button"
                          className={buttonClass({ size: 'sm' })}
                          disabled={action.blocked || order.dirty}
                          aria-label={`Editar ${label}`}
                          onClick={() => open({ kind: 'edit', section })}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className={buttonClass({ size: 'sm' })}
                          disabled={action.blocked || order.dirty}
                          aria-label={`Excluir ${label}`}
                          onClick={() => open({ kind: 'delete', section })}
                        >
                          Excluir
                        </button>
                      </span>
                    )}
                    {featured(section)}
                  </>
                ),
              },
            ]
          })}
        />
        {canManage && order.dirty && (
          <OrderActions
            busy={action.blocked}
            onSave={() =>
              void action.run(() => dispatch(reorderSections({ sectionIds: order.ids })))
            }
            onDiscard={order.discard}
          />
        )}
        {canManage && (
          <>
            <button
              type="button"
              className={`${buttonClass()} self-start`}
              disabled={full || action.blocked || order.dirty}
              onClick={() => open({ kind: 'create' })}
            >
              Acrescentar seção
            </button>
            {full && <p className={fieldHintClass}>A homepage aceita no máximo 30 seções.</p>}
          </>
        )}
      </section>
      <PublishedBlock
        emptyText={
          homepage.trail.unpublishedAt !== null
            ? 'Homepage retirada da vitrine.'
            : 'Nunca publicado.'
        }
      >
        {published}
      </PublishedBlock>
      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <SectionFormDialog
          section={dialog.kind === 'edit' ? dialog.section : undefined}
          collections={options.items}
          onSave={save}
          onClose={close}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmActionDialog
          title="Excluir a seção?"
          description={summary(dialog.section)}
          confirmLabel="Excluir"
          onClose={close}
          onConfirm={() => inDialog(() => dispatch(deleteSection({ id: dialog.section.id })))}
        />
      )}
      {dialog?.kind === 'unpublish' && (
        <ConfirmActionDialog
          title="Retirar a homepage da vitrine?"
          description="A loja pública fica sem composição de homepage."
          confirmLabel="Retirar"
          onClose={close}
          onConfirm={() => inDialog(() => dispatch(unpublishHomepage()))}
        />
      )}
    </>
  )
}
