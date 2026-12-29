import { formatStoreUnix } from '../../shared/domain/storeTime'
import { buttonClass, fieldHintClass } from '../../shared/ui/styles'
import {
  canOfferDelete,
  canOfferPublish,
  canOfferUnpublish,
  type PublicationStatus,
} from '../domain/publication'
import { ACTIONS_CLASS, NOTICE_CLASS } from './contentStyles'
import { STATUS_LABELS } from './statusLabels'

export interface PublicationPanelProps {
  status: PublicationStatus
  timeZone: string
  canManage: boolean
  /** Só páginas e banners: situação "no ar" calculada pelo servidor. */
  isLive?: boolean
  publishedAt?: number | null
  unpublishedAt?: number | null
  scheduledStartAt?: number | null
  scheduledEndAt?: number | null
  /** O rascunho difere do publicado. */
  unpublished?: boolean
  /** Publicar é oferecido mesmo sem alterações (informações e homepage). */
  alwaysPublishable?: boolean
  /** Motivo que deixa publicar e agendar indisponíveis. */
  blockedReason?: string
  busy?: boolean
  onPublish?: () => void
  onSchedule?: () => void
  onUnpublish?: () => void
  onDelete?: () => void
}

/** Situação, datas no fuso da loja e as transições válidas (research R4). */
export function PublicationPanel({
  status,
  timeZone,
  canManage,
  isLive,
  publishedAt,
  unpublishedAt,
  scheduledStartAt,
  scheduledEndAt,
  unpublished = false,
  alwaysPublishable = false,
  blockedReason,
  busy = false,
  onPublish,
  onSchedule,
  onUnpublish,
  onDelete,
}: PublicationPanelProps) {
  const date = (seconds: number) => formatStoreUnix(seconds, timeZone)
  const publishable = alwaysPublishable || canOfferPublish(status, { hasImage: true, unpublished })
  const disabled = busy || Boolean(blockedReason)

  return (
    <div className="mt-6 flex flex-col items-start gap-2 rounded-md border border-line bg-white p-4 text-sm">
      <p className="font-bold">Situação: {STATUS_LABELS[status]}</p>
      {isLive !== undefined && <p>{isLive ? 'No ar' : 'Fora do ar'}</p>}
      {publishedAt != null && <p>Publicada em {date(publishedAt)}</p>}
      {status === 'scheduled' && scheduledStartAt != null && (
        <p>
          {scheduledEndAt != null
            ? `Agendada de ${date(scheduledStartAt)} até ${date(scheduledEndAt)}`
            : `Agendada a partir de ${date(scheduledStartAt)}`}
        </p>
      )}
      {unpublishedAt != null && <p>Retirada em {date(unpublishedAt)}</p>}
      {unpublished && (
        <p role="status" className={NOTICE_CLASS}>
          Alterações não publicadas
        </p>
      )}
      {canManage && (
        <>
          <div className={ACTIONS_CLASS}>
            {onPublish && publishable && (
              <button
                type="button"
                className={buttonClass({ variant: 'primary' })}
                disabled={disabled}
                aria-busy={busy || undefined}
                onClick={onPublish}
              >
                {status === 'published' && unpublished ? 'Publicar alterações' : 'Publicar'}
              </button>
            )}
            {onSchedule && (
              <button
                type="button"
                className={buttonClass()}
                disabled={disabled}
                onClick={onSchedule}
              >
                Agendar…
              </button>
            )}
            {onUnpublish && canOfferUnpublish(status) && (
              <button type="button" className={buttonClass()} disabled={busy} onClick={onUnpublish}>
                Retirar da vitrine…
              </button>
            )}
            {onDelete && canOfferDelete(status) && (
              <button
                type="button"
                className={buttonClass({ variant: 'danger' })}
                disabled={busy}
                onClick={onDelete}
              >
                Excluir…
              </button>
            )}
          </div>
          {blockedReason && <p className={fieldHintClass}>{blockedReason}</p>}
        </>
      )}
    </div>
  )
}
