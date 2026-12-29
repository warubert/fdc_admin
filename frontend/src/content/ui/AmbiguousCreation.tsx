import Link from 'next/link'
import { buttonClass } from '../../shared/ui/styles'
import { MESSAGE_LINK_CLASS } from './contentStyles'

/**
 * Criação sem resposta confiável: nada é reenviado; a lista mostra o que aconteceu. O envio fica
 * travado até a pessoa confirmar que conferiu a lista, porque outro envio criaria outro item
 * (research R9).
 */
export function AmbiguousCreation({
  list,
  href,
  linkText,
  onAcknowledge,
}: {
  list: string
  href: string
  linkText: string
  onAcknowledge: () => void
}) {
  return (
    <>
      Não foi possível confirmar a criação. Confira a lista de {list} antes de tentar de novo.{' '}
      <Link href={href} className={MESSAGE_LINK_CLASS}>
        {linkText}
      </Link>{' '}
      <button type="button" className={buttonClass({ size: 'sm' })} onClick={onAcknowledge}>
        Já conferi a lista
      </button>
    </>
  )
}
