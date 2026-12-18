import { Suspense } from 'react'
import { LoginScreen } from '../../identity/ui/LoginScreen'
import { gateStatusClass } from '../../identity/ui/styles'

export default function LoginPage() {
  return (
    // `useSearchParams` (returnTo) exige uma fronteira de Suspense na pré-renderização.
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center px-4 py-6" aria-busy="true">
          <p className={gateStatusClass} role="status">
            Carregando…
          </p>
        </main>
      }
    >
      <LoginScreen />
    </Suspense>
  )
}
