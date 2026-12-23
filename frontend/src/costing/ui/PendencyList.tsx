'use client'

import { useId } from 'react'
import { pendencyLabel, type PendencyLookup } from '../domain/pendencyLabel'
import type { Pendency } from '../domain/variantCost'

/** Pendências da estimativa incompleta, na ordem da API e sem deduplicar. */
export function PendencyList({
  pendencies,
  references,
}: {
  pendencies: readonly Pendency[]
  references: PendencyLookup
}) {
  const titleId = useId()
  return (
    <div className="mt-3 flex flex-col gap-2">
      <h3 id={titleId} className="text-sm font-bold">
        Pendências
      </h3>
      <ul aria-labelledby={titleId} className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm">
        {pendencies.map((pendency, index) => (
          <li key={index}>{pendencyLabel(pendency, references)}</li>
        ))}
      </ul>
    </div>
  )
}
