import type { ReactNode } from 'react'
import { fieldHintClass } from '../../shared/ui/styles'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from './contentStyles'

/** Versão publicada, sempre em leitura e separada do rascunho. */
export function PublishedBlock({
  children,
  emptyText = 'Nunca publicado.',
}: {
  children: ReactNode | null
  emptyText?: string
}) {
  return (
    <section className={BLOCK_CLASS} aria-label="Publicado">
      <h2 className={SECTION_TITLE_CLASS}>Publicado</h2>
      {children ?? <p className={fieldHintClass}>{emptyText}</p>}
    </section>
  )
}
