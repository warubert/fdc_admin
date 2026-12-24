import type { ReactNode } from 'react'
import type { VariantLabel } from '../domain/variantLabel'

/** Produto e SKU atuais da variante numa célula de tabela (ADR-025). */
export function VariantLabelCell({ label, note }: { label: VariantLabel; note?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="wrap-anywhere">{label.productName}</span>
      <span className="font-mono text-[13px] text-ink-soft">{label.sku}</span>
      {note}
    </span>
  )
}
