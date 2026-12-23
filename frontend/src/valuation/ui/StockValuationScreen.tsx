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
import { loadMaterialReferences } from '../../engineering/application/referenceThunks'
import { shortId } from '../../engineering/domain/specificationFormat'
import { selectReferenceLookup } from '../../engineering/state/specificationSelectors'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { MOVEMENT_DELTA_CLASS } from '../../inventory/ui/stockStyles'
import { selectCanReadMaterials } from '../../materials/state/materialSelectors'
import { materialStockHref } from '../../materialStock/ui/materialStockRoute'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import {
  buttonClass,
  eyebrowClass,
  inputClass,
  labelClass,
  pageTitleClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  loadMaterialList,
  loadTenantTotals,
  VALUATION_PAGE_SIZE,
} from '../application/valuationThunks'
import { formatAverageCost, formatItemQuantity, NO_COST, NO_VALUE } from '../domain/valuationFormat'
import {
  selectCanReadItemValuation,
  selectMaterialList,
  selectTenantTotals,
} from '../state/valuationSelectors'
import { RETRY } from './valuationMessages'
import { costFilterParam, parseCostFilter, VALUATION_PATH, valuationHref } from './valuationRoute'

const TITLE = 'Estoque valorizado'
const VARIANT_NOTE =
  'O valor por variante está no estoque de cada variante e no resumo de custo do produto.'
const TOTALS_LOADING = 'Carregando totais…'
const TOTALS_FAILED = 'Totais indisponíveis.'
const LIST_LOADING = 'Carregando estoque valorizado…'
const LIST_FAILED = 'Não foi possível carregar o estoque valorizado.'
const LIST_EMPTY = 'Nenhum material com estoque nesta seleção.'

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
  const totals = useAppSelector(selectTenantTotals)
  const list = useAppSelector(selectMaterialList)
  const lookup = useAppSelector(selectReferenceLookup)
  const filterId = useId()

  const pageParam = parsePageParam(searchParams.get('pagina'))
  const costParam = parseCostFilter(searchParams.get('custo'))
  const page = pageParam.page
  const hasCost = costParam.hasCost
  const normalized = pageParam.normalized || costParam.normalized
  const beyondLimit = isBeyondOffsetLimit(page, VALUATION_PAGE_SIZE)
  const blocked = switching || normalized

  // Endereço inválido volta à lista sem consultar nada com ele.
  useEffect(() => {
    if (!switching && normalized) router.replace(VALUATION_PATH)
  }, [switching, normalized, router])

  const reloadTotals = useCallback(() => void dispatch(loadTenantTotals()), [dispatch])
  const reloadList = useCallback(
    () => void dispatch(loadMaterialList({ page, hasCost })),
    [dispatch, page, hasCost],
  )

  useEffect(() => {
    if (!blocked) reloadTotals()
  }, [blocked, reloadTotals])
  useEffect(() => {
    if (!blocked && !beyondLimit) reloadList()
  }, [blocked, beyondLimit, reloadList])
  // Nomes dos materiais: só com a permissão de leitura de materiais (research R7).
  useEffect(() => {
    if (!blocked && canReadMaterials) void dispatch(loadMaterialReferences())
  }, [blocked, canReadMaterials, dispatch])

  const navigate = (target: number) =>
    router.push(valuationHref({ page: target, hasCost }), { scroll: false })
  const changeFilter = (value: string) =>
    router.push(valuationHref({ page: 1, hasCost: parseCostFilter(value || null).hasCost }), {
      scroll: false,
    })

  const current = list.value?.page === page && list.value.hasCost === hasCost ? list.value : null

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

  const materialName = (id: string) => {
    const reference = lookup.materials.get(id)
    if (!reference) return `${shortId(id)}…`
    return reference.active ? reference.text : `${reference.text} (inativo)`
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
          <Link href={valuationHref({ page: 1, hasCost })} className={MESSAGE_LINK_CLASS}>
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
        <table className={TABLE_CLASS} aria-label="Materiais com estoque">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              {['Material', 'Quantidade', 'Valor', 'Custo médio'].map((label) => (
                <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {current.items.map((item) => (
              <tr key={item.itemId} className={TABLE_ROW_CLASS}>
                <td data-label="Material" className={TABLE_CELL_CLASS}>
                  {canReadMaterials ? (
                    <Link href={materialStockHref(item.itemId)} className={MESSAGE_LINK_CLASS}>
                      {materialName(item.itemId)}
                    </Link>
                  ) : (
                    <span>{`${shortId(item.itemId)}…`}</span>
                  )}
                </td>
                <td
                  data-label="Quantidade"
                  className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                >
                  {formatItemQuantity('material', item.quantity, item.unit)}
                </td>
                <td data-label="Valor" className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}>
                  {item.stockValue === null ? NO_COST : formatMoney(item.stockValue)}
                </td>
                <td
                  data-label="Custo médio"
                  className={`${TABLE_CELL_CLASS} ${MOVEMENT_DELTA_CLASS}`}
                >
                  {item.averageUnitCost === null
                    ? NO_VALUE
                    : formatAverageCost('material', item.averageUnitCost, item.unit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ListPagination
          label="Paginação dos materiais com estoque"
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
        <div className="flex flex-col gap-1.5">
          <label htmlFor={filterId} className={labelClass}>
            Custo
          </label>
          <select
            id={filterId}
            className={inputClass}
            value={costFilterParam(hasCost)}
            disabled={switching}
            onChange={(event) => changeFilter(event.target.value)}
          >
            {COST_OPTIONS.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </header>
      {totalsBody}
      <p className="mt-6 text-sm text-ink-soft">{VARIANT_NOTE}</p>
      {body}
    </section>
  )
}
