import { buttonClass, formErrorClass } from '../../shared/ui/styles'

/** Recusa do servidor no topo do diálogo, com "Recarregar versão" quando cabe. */
export function WriteFailure({
  failure,
  onReload,
}: {
  failure: { text: string; reload: boolean } | null
  onReload: () => void
}) {
  if (!failure) return null
  return (
    <div className="flex flex-col items-start gap-2">
      <p className={formErrorClass} role="alert">
        {failure.text}
      </p>
      {failure.reload && (
        <button type="button" className={buttonClass()} onClick={onReload}>
          Recarregar versão
        </button>
      )}
    </div>
  )
}
