import { Suspense } from 'react'
import { GateLoading } from '../../identity/ui/GateMessage'
import { PasswordResetConfirmScreen } from '../../identity/ui/PasswordResetScreens'

export default function PasswordResetConfirmPage() {
  return (
    // `useSearchParams` (token pela URL) exige uma fronteira de Suspense na pré-renderização.
    <Suspense fallback={<GateLoading text="Carregando…" />}>
      <PasswordResetConfirmScreen />
    </Suspense>
  )
}
