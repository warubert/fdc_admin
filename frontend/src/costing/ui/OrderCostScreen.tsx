'use client'

import { useEffect, useState } from 'react'
import { AccessDenied } from '../../identity/ui/Notices'
import { UNIT_SYMBOLS } from '../../materials/domain/unit'
import { OrderFrame, type OrderViewContext } from '../../production/ui/OrderFrame'
import { PRODUCTION_PATH } from '../../production/ui/productionRoute'
import { useEmployeeIndex } from '../../production/ui/useEmployeeIndex'
import { useLeftAfterTenantSwitch } from '../../production/ui/useLeaveAfterTenantSwitch'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadActualCost, loadVariance } from '../application/actualCostThunks'
import {
  UNKNOWN_MACHINE,
  UNKNOWN_MATERIAL,
  type ActualCostLine,
  type ReferenceNames,
} from '../domain/actualCost'
import {
  selectActualCostEntry,
  selectCanSeeActualCost,
  selectVarianceEntry,
} from '../state/costingSelectors'
import { ActualCostSection } from './ActualCostSection'
import { EMPLOYEE_HIDDEN, UNKNOWN_EMPLOYEE } from './costingMessages'
import { VarianceSection } from './VarianceSection'

/**
 * Custo real e variação da ordem (`/producao/{id}/custo`). Exige `costing.read` e
 * `production.read`; sem elas nada de custo é consultado.
 */
export function OrderCostScreen() {
  const canSee = useAppSelector(selectCanSeeActualCost)
  // Fora da verificação de permissão: a nova loja pode não dar custo e a página ainda precisa
  // voltar à lista de ordens.
  useLeftAfterTenantSwitch(PRODUCTION_PATH)
  if (!canSee) return <AccessDenied />
  return (
    <OrderFrame section="custo">{(context) => <OrderCostContent context={context} />}</OrderFrame>
  )
}

function OrderCostContent({ context }: { context: OrderViewContext }) {
  const { orderId, variantRef, names, left } = context
  const dispatch = useAppDispatch()
  const costEntry = useAppSelector((state) => selectActualCostEntry(state, orderId))
  const varianceEntry = useAppSelector((state) => selectVarianceEntry(state, orderId))
  const materials = useAppSelector((state) => state.specificationReferences.materials.items)
  const [costReloads, setCostReloads] = useState(0)
  const [varianceReloads, setVarianceReloads] = useState(0)

  useEffect(() => {
    if (!left) void dispatch(loadActualCost({ orderId }))
  }, [left, dispatch, orderId, costReloads])
  useEffect(() => {
    if (!left) void dispatch(loadVariance({ orderId }))
  }, [left, dispatch, orderId, varianceReloads])

  const hasEmployees = costEntry.value?.lines.some((line) => line.employeeId !== null) ?? false
  const employees = useEmployeeIndex(hasEmployees && !left)
  const { lookup } = names
  const references: ReferenceNames = {
    materialName: (id) => lookup.materials.get(id)?.text ?? null,
    workCenterName: (id) => lookup.workCenters.get(id)?.text ?? null,
    machineName: (id) => lookup.machines.get(id)?.text ?? null,
  }
  const referenceName = (line: ActualCostLine): string => {
    switch (line.sourceKind) {
      case 'labor_entry':
        if (!employees.canRead) return EMPLOYEE_HIDDEN
        return (
          (line.employeeId === null ? null : employees.nameOf(line.employeeId)) ?? UNKNOWN_EMPLOYEE
        )
      case 'machine_entry':
        return (
          (line.machineId === null ? null : references.machineName(line.machineId)) ??
          UNKNOWN_MACHINE
        )
      default:
        return (
          (line.materialId === null ? null : references.materialName(line.materialId)) ??
          UNKNOWN_MATERIAL
        )
    }
  }
  const unitSymbol = (materialId: string | null) => {
    const unit = materials.find((item) => item.id === materialId)?.baseUnit
    return unit ? UNIT_SYMBOLS[unit] : ''
  }

  return (
    <>
      <ActualCostSection
        entry={costEntry}
        names={references}
        referenceName={referenceName}
        unitSymbol={unitSymbol}
        onRetry={() => setCostReloads((count) => count + 1)}
      />
      <VarianceSection
        entry={varianceEntry}
        variantRef={variantRef}
        onRetry={() => setVarianceReloads((count) => count + 1)}
      />
    </>
  )
}
