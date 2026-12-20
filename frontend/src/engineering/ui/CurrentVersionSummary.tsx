import Link from 'next/link'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import type { SpecificationVersion } from '../domain/specification'
import { ENGINEERING_LINK_CLASS, ENGINEERING_PANEL_CLASS } from './engineeringStyles'
import { versionHref } from './specificationRoute'

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** Resumo da versão vigente: número, aprovação, contagens e link para a versão. */
export function CurrentVersionSummary({
  version,
  productId,
}: {
  version: SpecificationVersion
  productId: string
}) {
  return (
    <div className={ENGINEERING_PANEL_CLASS}>
      <p className="font-display text-base font-bold">Versão {version.versionNumber} — vigente</p>
      {version.approvedAt && <p>Aprovada em {formatOccurredAt(version.approvedAt)}</p>}
      <p>
        {plural(version.items.length, 'item', 'itens')} e{' '}
        {plural(version.operations.length, 'operação', 'operações')}
      </p>
      <Link
        href={versionHref(productId, version.variantId, version.id)}
        className={ENGINEERING_LINK_CLASS}
      >
        Ver versão {version.versionNumber}
      </Link>
    </div>
  )
}
