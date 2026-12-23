'use client'

import { useId, type ReactNode } from 'react'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import {
  formatLoss,
  formatMinutes,
  formatQuantity,
  referenceLabel,
  type ReferenceDisplay,
} from '../../engineering/domain/specificationFormat'
import { formatCost, formatMoney } from '../../shared/domain/decimalDisplay'
import { formatDateText } from '../../shared/domain/dateText'
import { formatDecimalText } from '../../materials/domain/conversion'
import type {
  AppliedMachineRate,
  AppliedRate,
  ComponentTotals,
  ItemCostLine,
  OperationCostLine,
  OverheadLine,
} from '../domain/variantCost'
import { ITEM_KIND_LABEL, NO_MACHINE, UNAVAILABLE } from './costingMessages'
import {
  COSTING_LIST_CLASS,
  COSTING_NUMBER_CLASS,
  COSTING_SECTION_TITLE_CLASS,
  COSTING_TOTAL_CLASS,
} from './costingStyles'

export interface CostReferences {
  readonly materials: ReadonlyMap<string, ReferenceDisplay>
  readonly workCenters: ReadonlyMap<string, ReferenceDisplay>
  readonly machines: ReadonlyMap<string, ReferenceDisplay>
}

export interface CostCompositionProps {
  items: readonly ItemCostLine[]
  operations: readonly OperationCostLine[]
  overhead: OverheadLine
  totals: ComponentTotals
  references: CostReferences
}

/** Custo ou nulo: seis casas, ou "Indisponível" (nunca zero). */
const costOrUnavailable = (value: string | null) =>
  value === null ? UNAVAILABLE : formatCost(value)

/**
 * Composição do custo (estimativa e snapshot): materiais e embalagens, operações, overhead e
 * totais. Só exibe o que a API devolve; nada é somado nem recalculado no cliente.
 */
export function CostComposition({
  items,
  operations,
  overhead,
  totals,
  references,
}: CostCompositionProps) {
  return (
    <>
      <ItemsTable items={items} references={references} />
      <OperationsTable operations={operations} references={references} />
      <OverheadBlock overhead={overhead} />
      <TotalsBlock totals={totals} />
    </>
  )
}

function Block({
  title,
  children,
  region = false,
}: {
  title: string
  children: ReactNode
  region?: boolean
}) {
  const titleId = useId()
  return (
    <section className="mt-6" aria-labelledby={region ? titleId : undefined}>
      <h3 id={titleId} className={COSTING_SECTION_TITLE_CLASS}>
        {title}
      </h3>
      {children}
    </section>
  )
}

const Head = ({ children }: { children: string }) => (
  <th scope="col" className={TABLE_HEADER_CLASS}>
    {children}
  </th>
)

const Cell = ({
  label,
  children,
  number = false,
}: {
  label: string
  children: ReactNode
  number?: boolean
}) => (
  <td
    data-label={label}
    className={number ? `${TABLE_CELL_CLASS} ${COSTING_NUMBER_CLASS}` : TABLE_CELL_CLASS}
  >
    {children}
  </td>
)

function ItemsTable({
  items,
  references,
}: {
  items: readonly ItemCostLine[]
  references: CostReferences
}) {
  return (
    <Block title="Materiais e embalagens">
      <div className="mt-3">
        <table className={TABLE_CLASS} aria-label="Materiais e embalagens">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <Head>Material</Head>
              <Head>Tipo</Head>
              <Head>Quantidade-base</Head>
              <Head>Perda planejada</Head>
              <Head>Necessidade bruta</Head>
              <Head>Custo médio</Head>
              <Head>Custo</Head>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.position} className={TABLE_ROW_CLASS}>
                <Cell label="Material">
                  {referenceLabel(references.materials.get(item.materialId), item.materialId)}
                </Cell>
                <Cell label="Tipo">{ITEM_KIND_LABEL[item.kind]}</Cell>
                <Cell label="Quantidade-base" number>
                  {formatQuantity(item.baseQuantity, item.baseUnit)}
                </Cell>
                <Cell label="Perda planejada" number>
                  {formatLoss(item.plannedLossPercent)}
                </Cell>
                <Cell label="Necessidade bruta" number>
                  {formatQuantity(item.grossQuantity, item.baseUnit)}
                </Cell>
                <Cell label="Custo médio" number>
                  {costOrUnavailable(item.averageUnitCost)}
                </Cell>
                <Cell label="Custo" number>
                  {costOrUnavailable(item.cost)}
                </Cell>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  )
}

/** "R$ X por hora" com a vigência e, na máquina, a composição da taxa. */
function RateText({ rate }: { rate: AppliedRate | AppliedMachineRate | null }) {
  if (!rate) return <>{UNAVAILABLE}</>
  return (
    <>
      <span className={COSTING_NUMBER_CLASS}>{formatCost(rate.hourlyRate)}</span>
      <span className="block text-xs text-ink-soft">
        desde {formatDateText(rate.effectiveFrom)}
      </span>
      {'depreciationPerHour' in rate && (
        <span className="block text-xs text-ink-soft">
          depreciação {formatCost(rate.depreciationPerHour)} · energia{' '}
          {formatCost(rate.energyPerHour)} · manutenção {formatCost(rate.maintenancePerHour)} por
          hora
        </span>
      )}
    </>
  )
}

function OperationsTable({
  operations,
  references,
}: {
  operations: readonly OperationCostLine[]
  references: CostReferences
}) {
  return (
    <Block title="Operações">
      <div className="mt-3">
        <table className={TABLE_CLASS} aria-label="Operações">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              <Head>Sequência</Head>
              <Head>Operação</Head>
              <Head>Centro</Head>
              <Head>Máquina</Head>
              <Head>Preparação (informativo, fora do custo)</Head>
              <Head>Minutos por unidade</Head>
              <Head>Taxa de mão de obra</Head>
              <Head>Mão de obra</Head>
              <Head>Taxa da máquina</Head>
              <Head>Máquina</Head>
            </tr>
          </thead>
          <tbody>
            {operations.map((operation) => (
              <tr key={operation.sequence} className={TABLE_ROW_CLASS}>
                <td data-label="Sequência" className={`${TABLE_MONO_CELL_CLASS}`}>
                  {operation.sequence}
                </td>
                <Cell label="Operação">{operation.name}</Cell>
                <Cell label="Centro">
                  {referenceLabel(
                    references.workCenters.get(operation.workCenterId),
                    operation.workCenterId,
                  )}
                </Cell>
                <Cell label="Máquina">
                  {operation.machineId === null
                    ? NO_MACHINE
                    : referenceLabel(
                        references.machines.get(operation.machineId),
                        operation.machineId,
                      )}
                </Cell>
                <Cell label="Preparação (informativo, fora do custo)" number>
                  {formatMinutes(operation.setupMinutes)}
                </Cell>
                <Cell label="Minutos por unidade" number>
                  {formatMinutes(operation.perUnitMinutes)}
                </Cell>
                <Cell label="Taxa de mão de obra">
                  <RateText rate={operation.laborRate} />
                </Cell>
                <Cell label="Mão de obra" number>
                  {costOrUnavailable(operation.laborCost)}
                </Cell>
                <Cell label="Taxa da máquina">
                  {operation.machineId === null ? (
                    NO_MACHINE
                  ) : (
                    <RateText rate={operation.machineRate} />
                  )}
                </Cell>
                <Cell label="Máquina" number>
                  {operation.machineId === null
                    ? NO_MACHINE
                    : costOrUnavailable(operation.machineCost)}
                </Cell>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  )
}

function Pair({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="font-bold">{label}</dt>
      <dd className={`m-0 ${COSTING_NUMBER_CLASS}`}>{children}</dd>
    </div>
  )
}

function OverheadBlock({ overhead }: { overhead: OverheadLine }) {
  return (
    <Block title="Overhead" region>
      <dl className={`mt-3 text-sm ${COSTING_LIST_CLASS}`}>
        <Pair label="Mão de obra direta (minutos)">
          {formatMinutes(overhead.directLaborMinutes)}
        </Pair>
        <Pair label="Mão de obra direta (horas)">
          {`${formatDecimalText(overhead.directLaborHours)} h`}
        </Pair>
        <Pair label="Taxa de overhead">
          {overhead.rate ? `${formatMoney(overhead.rate.hourlyRate)} por hora` : UNAVAILABLE}
        </Pair>
        <Pair label="Custo de overhead">{costOrUnavailable(overhead.cost)}</Pair>
      </dl>
    </Block>
  )
}

function TotalsBlock({ totals }: { totals: ComponentTotals }) {
  const rows: [string, string | null][] = [
    ['Materiais diretos', totals.directMaterial],
    ['Embalagem', totals.packaging],
    ['Mão de obra', totals.labor],
    ['Máquinas', totals.machine],
    ['Overhead', totals.overhead],
  ]
  return (
    <Block title="Totais" region>
      <dl className={`mt-3 text-sm ${COSTING_LIST_CLASS}`}>
        {rows.map(([label, value]) => (
          <Pair key={label} label={label}>
            {costOrUnavailable(value)}
          </Pair>
        ))}
        <div className="flex flex-wrap gap-x-2">
          <dt className="font-bold">Total</dt>
          <dd className={`m-0 ${COSTING_TOTAL_CLASS}`}>{costOrUnavailable(totals.total)}</dd>
        </div>
      </dl>
    </Block>
  )
}
