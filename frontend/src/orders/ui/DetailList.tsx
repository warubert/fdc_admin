import { Fragment, type ReactNode } from 'react'
import { SUMMARY_LABEL_CLASS, SUMMARY_LIST_CLASS, SUMMARY_VALUE_CLASS } from './orderStyles'

/** Rótulo e valor; linhas sem valor ficam de fora. */
export function DetailList({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className={SUMMARY_LIST_CLASS}>
      {rows
        .filter(([, value]) => value !== null && value !== undefined)
        .map(([label, value]) => (
          <Fragment key={label}>
            <dt className={SUMMARY_LABEL_CLASS}>{label}</dt>
            <dd className={`min-w-0 wrap-anywhere ${SUMMARY_VALUE_CLASS}`}>{value}</dd>
          </Fragment>
        ))}
    </dl>
  )
}
