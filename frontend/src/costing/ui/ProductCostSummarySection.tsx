'use client'

import Link from 'next/link'
import { useEffect, useId, useState } from 'react'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatMoney, formatPercent } from '../../shared/domain/decimalDisplay'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadProductCostSummary } from '../application/variantCostThunks'
import type { Margin, VariantCostRow } from '../domain/variantCost'
import { selectProductSummaryEntry } from '../state/costingSelectors'
import { ESTIMATE_STATUS_LABEL, NO_PRICE, NO_STANDARD, UNAVAILABLE } from './costingMessages'
import { variantCostHref } from './costingRoute'
import {
  COSTING_LINK_CLASS,
  COSTING_MESSAGE_CLASS,
  COSTING_NUMBER_CLASS,
  COSTING_PANEL_CLASS,
  COSTING_SECTION_TITLE_CLASS,
  COSTING_WARNING_CLASS,
} from './costingStyles'

const range = (label: string, min: string | null, max: string | null) =>
  min === null || max === null
    ? `${label}: ${UNAVAILABLE}`
    : `${label}: de ${formatMoney(min)} a ${formatMoney(max)}`

/** "R$ X · Y %"; parte ausente aparece como "Indisponível" (a margem nunca é recalculada). */
function marginShort(margin: Margin): string {
  if (margin.amount === null && margin.percent === null) return UNAVAILABLE
  const amount = margin.amount === null ? UNAVAILABLE : formatMoney(margin.amount)
  const percent = margin.percent === null ? UNAVAILABLE : formatPercent(margin.percent)
  return `${amount} · ${percent}`
}

/** Seção "Custo do produto"; só é montada por quem tem `costing.read` (nada é consultado sem). */
export function ProductCostSummarySection({ productId }: { productId: string }) {
  const dispatch = useAppDispatch()
  const entry = useAppSelector((state) => selectProductSummaryEntry(state, productId))
  const [reloads, setReloads] = useState(0)
  const titleId = useId()

  useEffect(() => {
    void dispatch(loadProductCostSummary({ productId }))
  }, [dispatch, productId, reloads])

  const summary = entry.value && entry.value.productId === productId ? entry.value : null
  let content
  if (!summary && entry.status === 'failed') {
    content = (
      <div className={COSTING_MESSAGE_CLASS}>
        <p role="alert">Custo do produto indisponível.</p>
        <button
          type="button"
          className={buttonClass()}
          onClick={() => setReloads((count) => count + 1)}
        >
          Tentar de novo
        </button>
      </div>
    )
  } else if (!summary) {
    content = <p className={COSTING_MESSAGE_CLASS}>Carregando custo do produto…</p>
  } else {
    const counts = [
      [summary.incompleteCount, 'com custo incompleto'],
      [summary.withoutSpecificationCount, 'sem ficha vigente'],
      [summary.withoutStandardCount, 'sem custo padrão'],
    ] as const
    content = (
      <>
        <div className={COSTING_PANEL_CLASS}>
          <p className="m-0">
            {range('Custo estimado', summary.minEstimatedCost, summary.maxEstimatedCost)}
          </p>
          <p className="m-0">
            {range('Custo padrão', summary.minStandardCost, summary.maxStandardCost)}
          </p>
          {counts
            .filter(([count]) => count > 0)
            .map(([count, text]) => (
              <p key={text} className="m-0">{`${count} ${text}`}</p>
            ))}
        </div>
        {summary.truncated && (
          <p className={`mt-3 ${COSTING_WARNING_CLASS}`}>
            O resumo considera só as 100 primeiras variantes.
          </p>
        )}
        {summary.variants.length > 0 && (
          <div className="mt-4">
            <table className={TABLE_CLASS} aria-label="Custo por variante">
              <thead className={TABLE_HEAD_CLASS}>
                <tr>
                  {[
                    'SKU',
                    'Situação',
                    'Custo estimado',
                    'Custo padrão',
                    'Preço',
                    'Margem estimada',
                    'Margem padrão',
                  ].map((title) => (
                    <th key={title} scope="col" className={TABLE_HEADER_CLASS}>
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.variants.map((row) => (
                  <SummaryRow key={row.variantId} productId={productId} row={row} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>
    )
  }

  return (
    <section className="mt-8" aria-labelledby={titleId}>
      <h2 id={titleId} className={COSTING_SECTION_TITLE_CLASS}>
        Custo do produto
      </h2>
      {content}
    </section>
  )
}

function SummaryRow({ productId, row }: { productId: string; row: VariantCostRow }) {
  const number = `${TABLE_CELL_CLASS} ${COSTING_NUMBER_CLASS}`
  return (
    <tr className={TABLE_ROW_CLASS}>
      <td data-label="SKU" className={TABLE_CELL_CLASS}>
        <Link href={variantCostHref(productId, row.variantId)} className={COSTING_LINK_CLASS}>
          {row.sku}
        </Link>
        {row.variantStatus === 'archived' && ' (arquivada)'}
      </td>
      <td data-label="Situação" className={TABLE_CELL_CLASS}>
        {ESTIMATE_STATUS_LABEL[row.estimateStatus]}
      </td>
      <td data-label="Custo estimado" className={number}>
        {row.estimatedCost === null ? UNAVAILABLE : formatMoney(row.estimatedCost)}
      </td>
      <td data-label="Custo padrão" className={number}>
        {row.standardCost === null ? NO_STANDARD : formatMoney(row.standardCost)}
      </td>
      <td data-label="Preço" className={number}>
        {row.price === null ? NO_PRICE : formatMoney(row.price.amount)}
      </td>
      <td data-label="Margem estimada" className={number}>
        {marginShort(row.estimatedMargin)}
      </td>
      <td data-label="Margem padrão" className={number}>
        {marginShort(row.standardMargin)}
      </td>
    </tr>
  )
}
