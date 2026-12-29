import { useId, type ReactNode } from 'react'
import { METRICS_SECTION_CLASS, SECTION_TITLE_CLASS } from './metricsStyles'

/** Bloco do painel com título, que também nomeia a região. */
export function MetricsSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <section className={METRICS_SECTION_CLASS} aria-labelledby={titleId}>
      <h2 id={titleId} className={SECTION_TITLE_CLASS}>
        {title}
      </h2>
      {children}
    </section>
  )
}
