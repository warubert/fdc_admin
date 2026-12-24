'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, type ReactNode } from 'react'
import { isBeyondOffsetLimit, parsePageParam } from '../../catalog/domain/listPagination'
import {
  CATALOG_MESSAGE_CLASS,
  MESSAGE_LINK_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { variantStockHref } from '../../inventory/ui/stockRoute'
import { MOVEMENT_DELTA_CLASS } from '../../inventory/ui/stockStyles'
import { selectCanReadProducts } from '../../catalog/state/productSelectors'
import { selectCanReadMaterials } from '../../materials/state/materialSelectors'
import { materialStockHref } from '../../materialStock/ui/materialStockRoute'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import { VariantLabelCell } from '../../shared/ui/VariantLabelCell'
import {
  buttonClass,
  eyebrowClass,
  inputClass,
  labelClass,
  pageTitleClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  loadTenantTotals,
  loadValuationList,
  VALUATION_PAGE_SIZE,
} from '../application/valuationThunks'
import type { ItemValuation } from '../domain/valuation'
import { formatAverageCost, formatItemQuantity, NO_COST, NO_VALUE } from '../domain/valuationFormat'
import {
  selectCanReadItemValuation,
  selectTenantTotals,
  selectValuationList,
} from '../state/valuationSelectors'
import { RETRY } from './valuationMessages'
import {
  costFilterParam,
  kindFilterParam,
  parseCostFilter,
  parseKindFilter,
  VALUATION_PATH,
  valuationHref,
} from './valuationRoute'

const TITLE = 'Estoque valorizado'
const TOTALS_LOADING = 'Carregando totais…'
const TOTALS_FAILED = 'Totais indisponíveis.'
const LIST_LOADING = 'Carregando estoque valorizado…'
const LIST_FAILED = 'Não foi possível carregar o estoque valorizado.'
const LIST_EMPTY = 'Nenhum item com estoque nesta seleção.'

const KIND_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'variantes', label: 'Variantes' },
  { value: 'materiais', label: 'Materiais' },
]

const KIND_LABEL: Record<ItemValuation['itemKind'], string> = {
  variant: 'Variante',
  material: 'Material',
}

// "R$ 1.958,070000 por unidade" não cabe numa linha em 320 px: no celular o custo médio quebra.
const AVERAGE_COST_CLASS = 'tabular-nums sm:text-right sm:whitespace-nowrap'

const COST_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'com', label: 'Com custo' },
  { value: 'sem', label: 'Sem custo' },
]

/** Estoque valorizado da loja (`/custos/estoque`; contracts/ui-costs.md, research R13). */
export function StockValuationScreen() {
  const canRead = useAppSelector(selectCanReadItemValuation)
  if (!canRead) return <AccessDenied />
  return <StockValuationContent />
}

function StockValuationContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const canReadMaterials = useAppSelector(selectCanReadMaterials)
  const canReadProducts = useAppSelector(selectCanReadProducts)
  const totals = useAppSelector(selectTenantTotals)
  const list = useAppSelector(selectValuationList)
  const kindFilterId = useId()
  const costFilterId = useId()

  const pageParam = parsePageParam(searchParams.get('pagina'))
  const kindParam = parseKindFilter(searchParams.get('tipo'))
  const costParam = parseCostFilter(searchParams.get('custo'))
  const page = pageParam.page
  const itemKind = kindParam.itemKind
  const hasCost = costParam.hasCost
  const normalized = pageParam.normalized || kindParam.normalized || costParam.normalized
  const beyondLimit = isBeyondOffsetLimit(page, VALUATION_PAGE_SIZE)
  const blocked = switching || normalized

  // Endereço inválido volta à lista sem consultar nada com ele.
  useEffect(() => {
    if (!switching && normalized) router.replace(VALUATION_PATH)
  }, [switching, normalized, router])

  const reloadTotals = useCallback(() => void dispatch(loadTenantTotals()), [dispatch])
  const reloadList = useCallback(
    () => void dispatch(loadValuationList({ page, itemKind, hasCost })),
    [dispatch, page, itemKind, hasCost],
  )

  useEffect(() => {
    if (!blocked) reloadTotals()
  }, [blocked, reloadTotals])
  useEffect(() => {
    if (!blocked && !beyondLimit) reloadList()
  }, [blocked, beyondLimit, reloadList])
  const navigate = (target: number) =>
    router.push(valuationHref({ page: target, itemKind, hasCost }), { scroll: false })
  const changeKind = (value: string) =>
    router.push(
      valuationHref({ page: 1, itemKind: parseKindFilter(value || null).itemKind, hasCost }),
      { scroll: false },
    )
  const changeCost = (value: string) =>
    router.push(
      valuationHref({ page: 1, itemKind, hasCost: parseCostFilter(value || null).hasCost }),
      { scroll: false },
    )

  const current =
    list.value?.page === page && list.value.itemKind === itemKind && list.value.hasCost === hasCost
      ? list.value
      : null

  let totalsBody: ReactNode
  if (totals.value) {
    totalsBody = (
      <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-2">
        <li className="font-display text-xl font-bold">
          Valor total em estoque: {formatMoney(totals.value.totals.stockValue)}
        </li>
        <li className="self-end text-sm text-ink-soft">
          {totals.value.totals.valuedItems} itens valorizados
        </li>
        <li className="self-end text-sm text-ink-soft">
          {totals.value.totals.uncostedItems} itens sem custo
        </li>
      </ul>
    )
  } else if (totals.status === 'failed') {
    totalsBody = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{TOTALS_FAILED}</p>
        <button type="button" className={buttonClass()} onClick={reloadTotals}>
          {RETRY}
        </button>
      </div>
    )
  } else {
    totalsBody = (
      <p className={CATALOG_MESSAGE_CLASS} role="status">
        {TOTALS_LOADING}
      </p>
    )
  }

  // Produto, SKU e nome do material vêm da própria lista (ADR-025); o link só com a leitura
  // do destino.
  const itemCell = (item: ItemValuation) => {
    if (item.variant) {
      const label = <VariantLabelCell label={item.variant} />
      return canReadProducts ? (
        <Link
          href={variantStockHref(item.variant.productId, item.itemId)}
          className={MESSAGE_LINK_CLASS}
        >
          {label}
        </Link>
      ) : (
        label
      )
    }
    const name = item.material?.name ?? ''
    return canReadMaterials ? (
      <Link href={materialStockHref(item.itemId)} className={MESSAGE_LINK_CLASS}>
        {name}
      </Link>
    ) : (
      <span>{name}</span>
    )
  }

  let body: ReactNode
  if (list.status === 'failed' && !current) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{LIST_FAILED}</p>
        <button type="button" className={buttonClass()} onClick={reloadList}>
          {RETRY}
        </button>
      </div>
    )
  } else if (beyondLimit || (current && current.items.length === 0)) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>{LIST_EMPTY}</p>
        {page > 1 && (
          <Link href={valuationHref({ page: 1, itemKind, hasCost })} className={MESSAGE_LINK_CLASS}>
            Ir para a primeira página
          </Link>
        )}
      </div>
    )
  } else if (!current) {
    body = (
      <p className={CATALOG_MESSAGE_CLASS} role="status">
        {LIST_LOADING}
      </p>
    )
  } else {
    body = (
      <div className="mt-5" aria-busy={list.status === 'loading' || undefined}>
        <table className={TABLE_CLASS} aria-label="Itens com estoque">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              {['Item', 'Tipo', 'Quantidade', 'Valor', 'Custo médio'].map((label) => (
                <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {current.items.map((item) => (
              <tr key={`${item.itemKind}:${item.itemId}`} className={TABLE_ROW_CLASS}>
                <td data-label="Item" className={TABLE_CELL_CLASS}>
                  {itemCell(item)}
                </td>
                <td data-label="Tipo" className={TABLE_CELL_CLASS}>
                  {KIND_LABEL[item.itemKind]}
                </td>
                <td
                  data-label="Quantidade"
                  className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                >
                  {formatItemQuantity(item.itemKind, item.quantity, item.unit)}
                </td>
                <td data-label="Valor" className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}>
                  {item.stockValue === null ? NO_COST : formatMoney(item.stockValue)}
                </td>
                <td
                  data-label="Custo médio"
                  className={`${TABLE_CELL_CLASS} ${AVERAGE_COST_CLASS}`}
                >
                  {item.averageUnitCost === null
                    ? NO_VALUE
                    : formatAverageCost(item.itemKind, item.averageUnitCost, item.unit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ListPagination
          label="Paginação dos itens com estoque"
          page={page}
          itemCount={current.items.length}
          pageSize={VALUATION_PAGE_SIZE}
          loading={list.status === 'loading'}
          onNavigate={navigate}
        />
      </div>
    )
  }

  return (
    <section>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className={eyebrowClass}>CUSTOS</p>
          <h1 tabIndex={-1} className={pageTitleClass}>
            {TITLE}
          </h1>
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={kindFilterId} className={labelClass}>
              Tipo
            </label>
            <select
              id={kindFilterId}
              className={inputClass}
              value={kindFilterParam(itemKind)}
              disabled={switching}
              onChange={(event) => changeKind(event.target.value)}
            >
              {KIND_OPTIONS.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={costFilterId} className={labelClass}>
              Custo
            </label>
            <select
              id={costFilterId}
              className={inputClass}
              value={costFilterParam(hasCost)}
              disabled={switching}
              onChange={(event) => changeCost(event.target.value)}
            >
              {COST_OPTIONS.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>
      {totalsBody}
      {body}
    </section>
  )
}
