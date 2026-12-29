'use client'

import { useState } from 'react'
import { useAction, type ThunkOutcome } from '../../shared/ui/useAction'
import type { ReasonMessages } from '../../shared/ui/errorText'
import { formErrorClass } from '../../shared/ui/styles'
import {
  selectCanManageContent,
  selectStorefrontSettings,
  selectStoreTimeZone,
} from '../../storefront/state/storefrontSelectors'
import { useAppSelector } from '../../store/hooks'
import type { ContentError } from '../domain/contentError'
import type { PublicationStatus, PublicationTrail, Schedule } from '../domain/publication'
import { ConfirmActionDialog } from './ConfirmActionDialog'
import { contentErrorText } from './contentMessages'
import { PublicationPanel } from './PublicationPanel'
import { ScheduleDialog } from './ScheduleDialog'

export interface PublishableResource {
  readonly status: PublicationStatus
  readonly isLive: boolean
  readonly trail: PublicationTrail
  readonly scheduledStartAt: number | null
  readonly scheduledEndAt: number | null
}

interface Texts {
  unpublishTitle: string
  unpublishDescription: string
  deleteTitle: string
  deleteDescription: string
}

/** Situação de página ou banner com publicar, agendar, retirar e excluir. */
export function PublicationSection({
  resource,
  unpublished,
  blockedReason,
  reasons,
  texts,
  onPublish,
  onSchedule,
  onUnpublish,
  onDelete,
  onDeleted,
}: {
  resource: PublishableResource
  unpublished: boolean
  blockedReason?: string
  reasons: ReasonMessages
  texts: Texts
  onPublish: () => PromiseLike<ThunkOutcome>
  onSchedule: (schedule: Schedule) => PromiseLike<ThunkOutcome>
  onUnpublish: () => PromiseLike<ThunkOutcome>
  onDelete: () => PromiseLike<ThunkOutcome>
  onDeleted: () => void
}) {
  const canManage = useAppSelector(selectCanManageContent)
  const timeZone = useAppSelector(selectStoreTimeZone)
  const settings = useAppSelector(selectStorefrontSettings)
  const action = useAction<ContentError>()
  const [dialog, setDialog] = useState<'schedule' | 'unpublish' | 'delete' | null>(null)
  const close = () => {
    setDialog(null)
    action.clear()
  }

  /** Recusa como texto para o diálogo; fecha quando dá certo. */
  async function inDialog(call: () => PromiseLike<ThunkOutcome>, done = close) {
    const result = await action.run(call)
    if (result.ok) {
      done()
      return null
    }
    return result.error ? contentErrorText(result.error, reasons) : null
  }

  return (
    <>
      <PublicationPanel
        status={resource.status}
        timeZone={timeZone}
        canManage={canManage}
        isLive={resource.isLive}
        publishedAt={resource.trail.publishedAt}
        unpublishedAt={resource.trail.unpublishedAt}
        scheduledStartAt={resource.scheduledStartAt}
        scheduledEndAt={resource.scheduledEndAt}
        unpublished={unpublished}
        busy={action.blocked}
        blockedReason={blockedReason}
        onPublish={() => void action.run(onPublish)}
        onSchedule={() => {
          action.clear()
          setDialog('schedule')
        }}
        onUnpublish={() => {
          action.clear()
          setDialog('unpublish')
        }}
        onDelete={() => {
          action.clear()
          setDialog('delete')
        }}
      />
      {dialog === null && action.error && (
        <p className={formErrorClass} role="alert">
          {contentErrorText(action.error, reasons, action.waiting)}
        </p>
      )}
      {dialog === 'schedule' && (
        <ScheduleDialog
          timeZone={timeZone}
          loadingTimeZone={!settings.data && settings.status !== 'failed'}
          now={() => Date.now()}
          onSchedule={(schedule) => inDialog(() => onSchedule(schedule))}
          onClose={close}
        />
      )}
      {dialog === 'unpublish' && (
        <ConfirmActionDialog
          title={texts.unpublishTitle}
          description={texts.unpublishDescription}
          confirmLabel="Retirar"
          onConfirm={() => inDialog(onUnpublish)}
          onClose={close}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmActionDialog
          title={texts.deleteTitle}
          description={texts.deleteDescription}
          confirmLabel="Excluir"
          onConfirm={() => inDialog(onDelete, onDeleted)}
          onClose={close}
        />
      )}
    </>
  )
}
