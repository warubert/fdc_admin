import type { ReactNode } from 'react'

/** Tela de estado do acesso (carregamento, aviso ou erro) fora do painel. */
export function GateMessage({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  return (
    <main className="gate" aria-busy={busy || undefined}>
      <div className="gate-card">{children}</div>
    </main>
  )
}

export function GateLoading({ text }: { text: string }) {
  return (
    <GateMessage busy>
      <p className="gate-status" role="status">
        {text}
      </p>
    </GateMessage>
  )
}
