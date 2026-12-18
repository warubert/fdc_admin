'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'
import { textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import { handleForbidden } from '../application/thunks'
import { GateMessage } from './GateMessage'
import { LogoutButton } from './LogoutButton'
import { gateActionsClass, gateTextClass, gateTitleClass, noticeTitleClass } from './styles'

const NOTICE_CLASS = 'flex max-w-140 flex-col gap-3'

export function NoTenantNotice() {
  return (
    <GateMessage>
      <h1 className={gateTitleClass}>Sua conta ainda não tem acesso a nenhuma loja.</h1>
      <p className={gateTextClass}>Peça a um responsável pela loja um convite de acesso.</p>
      <div className={gateActionsClass}>
        <LogoutButton />
      </div>
    </GateMessage>
  )
}

/** Resposta 403 de uma área: recarrega papel e permissões uma vez, sem revelar dados. */
export function AccessDenied() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    void dispatch(handleForbidden())
  }, [dispatch])

  return (
    <section className={NOTICE_CLASS}>
      <h1 className={noticeTitleClass}>Você não tem permissão para acessar esta área.</h1>
      <p className="text-ink-soft">
        Se o seu acesso mudou recentemente, as permissões foram atualizadas.
      </p>
    </section>
  )
}

/** Resposta 404: não diz se o recurso existe em outra loja. */
export function NotFoundNotice() {
  return (
    <section className={NOTICE_CLASS}>
      <h1 className={noticeTitleClass}>Não encontramos o que você procura.</h1>
      <p className="text-ink-soft">Verifique o endereço ou volte à visão geral.</p>
      <Link href="/" className={textLinkClass}>
        <ArrowLeft size={17} aria-hidden="true" /> Voltar à visão geral
      </Link>
    </section>
  )
}
