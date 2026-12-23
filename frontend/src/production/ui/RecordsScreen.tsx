'use client'

import { buttonClass } from '../../shared/ui/styles'
import { ConsumptionDialog } from './ConsumptionDialog'
import { LaborDialog } from './LaborDialog'
import { LossDialog } from './LossDialog'
import { MachineDialog } from './MachineDialog'
import { OrderFrame, type OrderViewContext } from './OrderFrame'
import { PRODUCTION_MESSAGE_CLASS } from './productionStyles'
import { RecordSection } from './RecordSection'
import { ScrapDialog } from './ScrapDialog'
import { useEmployeeIndex } from './useEmployeeIndex'

/** Apontamentos da ordem (`/producao/{id}/apontamentos`). */
export function RecordsScreen() {
  return <OrderFrame section="apontamentos">{(context) => <RecordsView {...context} />}</OrderFrame>
}

function RecordsView({ order, canManage, names, reload, left }: OrderViewContext) {
  const employees = useEmployeeIndex(!left)
  const common = { order, names, canManage, left, onReload: reload }
  const dialogProps = (props: {
    page: number
    onClose: () => void
    onRecorded: () => void
    returnFocusFallback: () => HTMLElement | null
  }) => ({ ...props, order, names, onReload: reload })

  return (
    <div className="flex flex-col gap-8">
      <RecordSection
        {...common}
        kind="consumption"
        title="Consumo de material"
        openLabel="Registrar consumo"
        employeeName={employees.nameOf}
        renderDialog={(props) => <ConsumptionDialog {...dialogProps(props)} />}
      />
      <RecordSection
        {...common}
        kind="loss"
        title="Perda de material"
        openLabel="Registrar perda"
        employeeName={employees.nameOf}
        renderDialog={(props) => <LossDialog {...dialogProps(props)} />}
      />
      <RecordSection
        {...common}
        kind="labor"
        title="Mão de obra"
        openLabel="Registrar mão de obra"
        employeeName={employees.nameOf}
        canRegister={employees.canRead}
        notice={employees.canRead ? undefined : 'Sem permissão para ver colaboradores.'}
        renderDialog={(props) => (
          <LaborDialog {...dialogProps(props)} employees={employees.employees} />
        )}
      />
      {employees.failed && (
        <div className={PRODUCTION_MESSAGE_CLASS}>
          <p role="alert">Não foi possível carregar os colaboradores.</p>
          <button type="button" className={buttonClass()} onClick={employees.retry}>
            Tentar de novo
          </button>
        </div>
      )}
      <RecordSection
        {...common}
        kind="machine"
        title="Máquina"
        openLabel="Registrar máquina"
        employeeName={employees.nameOf}
        renderDialog={(props) => <MachineDialog {...dialogProps(props)} />}
      />
      <RecordSection
        {...common}
        kind="scrap"
        title="Refugo"
        openLabel="Registrar refugo"
        employeeName={employees.nameOf}
        renderDialog={(props) => <ScrapDialog {...dialogProps(props)} />}
      />
    </div>
  )
}
