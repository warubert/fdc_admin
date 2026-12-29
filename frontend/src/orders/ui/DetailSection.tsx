import { useId, type ReactNode } from 'react'
import { DETAIL_SECTION_CLASS, SECTION_TITLE_CLASS } from './orderStyles'

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className={DETAIL_SECTION_CLASS} aria-labelledby={id}>
      <h2 id={id} className={SECTION_TITLE_CLASS}>
        {title}
      </h2>
      {children}
    </section>
  )
}
