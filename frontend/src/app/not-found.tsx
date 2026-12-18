import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { pageTitleClass, textLinkClass } from '../shared/ui/styles'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-200 flex-col items-start justify-center gap-4 p-8">
      <p className="text-[10px] font-bold text-eyebrow">404</p>
      <h1 className={pageTitleClass}>Página não encontrada</h1>
      <Link href="/" className={`${textLinkClass} text-sm`}>
        <ArrowLeft size={17} aria-hidden="true" /> Voltar ao início
      </Link>
    </main>
  )
}
