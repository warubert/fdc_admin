import { buttonClass } from './styles'

/** Salvar ou descartar a ordem local, quando ela difere da do servidor. */
export function OrderActions({
  busy,
  onSave,
  onDiscard,
}: {
  busy: boolean
  onSave: () => void
  onDiscard: () => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={buttonClass({ variant: 'primary' })}
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={onSave}
      >
        Salvar ordem
      </button>
      <button type="button" className={buttonClass()} disabled={busy} onClick={onDiscard}>
        Descartar ordem
      </button>
    </div>
  )
}
