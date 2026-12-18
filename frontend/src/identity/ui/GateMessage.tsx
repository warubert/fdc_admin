import type { ReactNode } from 'react'
import { gateStatusClass } from './styles'

/** Tela de estado do acesso (carregamento, aviso ou erro) fora do painel. */
export function GateMessage({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-6" aria-busy={busy || undefined}>
      <div className="flex w-full max-w-105 flex-col gap-4 rounded-[10px] border border-line bg-white px-[18px] py-6 sm:p-8">
        {children}
      </div>
    </main>
  )
}

export function GateLoading({ text }: { text: string }) {
  return (
    <GateMessage busy>
      <p className={gateStatusClass} role="status">
        {text}
      </p>
    </GateMessage>
  )
}
