import { Suspense } from 'react'
import { LoginScreen } from '../../identity/ui/LoginScreen'

export default function LoginPage() {
  return (
    // `useSearchParams` (returnTo) exige uma fronteira de Suspense na pré-renderização.
    <Suspense
      fallback={
        <main className="login-page" aria-busy="true">
          <p className="gate-status" role="status">
            Carregando…
          </p>
        </main>
      }
    >
      <LoginScreen />
    </Suspense>
  )
}
