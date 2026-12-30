'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { CATALOG_MESSAGE_CLASS, SECTION_TITLE_CLASS } from '../../catalog/ui/catalogStyles'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatIsoDateTime } from '../../shared/domain/dateTime'
import { buttonClass, eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadShippingSettings } from '../application/shippingThunks'
import {
  selectCanManageShipping,
  selectCanReadShipping,
  selectCarrier,
  selectShippingSettings,
} from '../state/shippingSelectors'
import { CarrierSection } from './CarrierSection'
import { shippingErrorMessage } from './shippingMessages'
import { ShippingSettingsForm } from './ShippingSettingsForm'
import { ShippingSettingsView } from './ShippingSettingsView'

/** Área "Frete" (contracts/ui-routes.md). */
export function ShippingScreen() {
  const canRead = useAppSelector(selectCanReadShipping)
  // A cada troca de loja a tela recomeça: o rascunho da loja anterior é descartado.
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <ShippingContent key={contextVersion} />
}

function ShippingContent() {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const canManage = useAppSelector(selectCanManageShipping)
  const { status, data, error } = useAppSelector(selectShippingSettings)
  const hasCarrier = useAppSelector(selectCarrier)?.available ?? false
  // Quem começou a editar continua no formulário mesmo que um `403` retire a gestão.
  const [editing, setEditing] = useState(canManage)
  if (canManage && !editing) setEditing(true)

  const reload = useCallback(() => {
    void dispatch(loadShippingSettings())
  }, [dispatch])

  useEffect(() => {
    if (!switching) reload()
  }, [switching, reload])

  let body: ReactNode = null
  if (status === 'failed') {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{shippingErrorMessage(error ?? { kind: 'unexpected' })}</p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (status === 'ready' && data) {
    body = editing ? (
      <ShippingSettingsForm settings={data} canManage={canManage} />
    ) : (
      <ShippingSettingsView settings={data} />
    )
  }
  const loading = status === 'idle' || status === 'loading'

  return (
    <section>
      <header className="border-b border-line pb-6">
        <p className={eyebrowClass}>LOJA</p>
        <h1 className={pageTitleClass}>Frete</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Regras usadas pela loja pública para cotar a entrega. O prazo é uma estimativa em dias
          corridos.
        </p>
        {status === 'ready' && data?.updatedAt && (
          <p className="mt-1 text-xs text-muted">
            Atualizado em {formatIsoDateTime(data.updatedAt)}.
          </p>
        )}
      </header>
      <CarrierSection canManage={canManage} editing={editing} />
      {hasCarrier && <h2 className={`${SECTION_TITLE_CLASS} mt-8`}>Tabela por região</h2>}
      {loading && (
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando frete…
        </p>
      )}
      {body}
    </section>
  )
}
