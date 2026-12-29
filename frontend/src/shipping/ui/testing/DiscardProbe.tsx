// Apenas para testes.
import { useConfirmDiscard } from '../../../identity/ui/unsavedChangesContext'

/** Pergunta se há algo a descartar, como o seletor de loja e o logout. */
export function DiscardProbe({ onAnswer }: { onAnswer: (discard: boolean) => void }) {
  const confirmDiscard = useConfirmDiscard()
  return (
    <button type="button" onClick={() => void confirmDiscard().then(onAnswer)}>
      Sair da página
    </button>
  )
}
