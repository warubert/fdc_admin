import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="not-found">
      <p className="eyebrow">404</p>
      <h1>Página não encontrada</h1>
      <Link href="/">
        <ArrowLeft size={17} aria-hidden="true" /> Voltar ao início
      </Link>
    </main>
  )
}
