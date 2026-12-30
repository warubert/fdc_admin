'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CATALOG_STATUS_CLASS,
  NOTICE_CLASS,
  SECTION_TITLE_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatBrl } from '../../catalog/domain/money'
import { ConfirmActionDialog } from '../../content/ui/ConfirmActionDialog'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { formatIsoDateTime } from '../../shared/domain/dateTime'
import { errorText } from '../../shared/ui/errorText'
import { ReadFields } from '../../shared/ui/ReadFields'
import { LoadFailure } from '../../shared/ui/ScreenStates'
import { buttonClass } from '../../shared/ui/styles'
import { useAction } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { disconnectCarrier, loadCarrier } from '../application/shippingThunks'
import type { Carrier } from '../domain/carrier'
import { formatPostalCode } from '../domain/postalCode'
import type { ShippingError } from '../domain/shippingSettings'
import { selectCarrier } from '../state/shippingSelectors'
import { CarrierSettingsForm } from './CarrierSettingsForm'
import { CarrierTokenForm } from './CarrierTokenForm'
import {
  CARRIER_CONNECTED,
  CARRIER_DISCONNECTED,
  CARRIER_REASONS,
  CARRIER_SAVED,
  carrierNotice,
} from './carrierMessages'
import { CARRIER_CLASS, ROW_ACTIONS_CLASS } from './shippingStyles'

export interface CarrierSectionProps {
  canManage: boolean
  /** Mostra os controles; continua verdadeiro, com tudo bloqueado, se um `403` retirar a gestão. */
  editing: boolean
}

/** Integração com o SuperFrete; escondida quando a plataforma não a oferece. */
export function CarrierSection({ canManage, editing }: CarrierSectionProps) {
  const dispatch = useAppDispatch()
  const load = useCallback(() => dispatch(loadCarrier()), [dispatch])
  const { ready, error, waiting, reload } = useLoad<ShippingError>(load)
  const carrier = useAppSelector(selectCarrier)

  if (error) {
    return (
      <section className={CARRIER_CLASS} aria-label="SuperFrete">
        <h2 className={SECTION_TITLE_CLASS}>SuperFrete</h2>
        <LoadFailure
          message={`Não foi possível carregar o SuperFrete. ${errorText(error, CARRIER_REASONS, waiting)}`}
          disabled={waiting > 0}
          onRetry={reload}
        />
      </section>
    )
  }
  // Sem aviso de carregamento: ainda não se sabe se a seção existe.
  if (!ready || !carrier?.available) return null
  return editing ? (
    <CarrierControls carrier={carrier} canManage={canManage} />
  ) : (
    <section className={CARRIER_CLASS} aria-label="SuperFrete">
      <h2 className={SECTION_TITLE_CLASS}>SuperFrete</h2>
      <CarrierNotice carrier={carrier} />
      <ReadFields
        fields={[
          ['Conexão', connectionLabel(carrier)],
          ['Cotação pelo SuperFrete', carrier.enabled ? 'Ativada' : 'Desativada'],
          [
            'CEP de origem',
            carrier.originPostalCode === null ? null : formatPostalCode(carrier.originPostalCode),
          ],
          [
            'Frete grátis na opção mais barata',
            carrier.freeShippingMinSubtotal === null
              ? null
              : `A partir de ${formatBrl(carrier.freeShippingMinSubtotal)}`,
          ],
        ]}
      />
    </section>
  )
}

function connectionLabel({ status, connectedAt }: Carrier): string {
  if (status === 'rejected') return 'Token recusado'
  if (status === 'disconnected') return 'Não conectado'
  return connectedAt === null ? 'Conectado' : `Conectado em ${formatIsoDateTime(connectedAt)}`
}

function CarrierNotice({ carrier }: { carrier: Carrier }) {
  const notice = carrierNotice(carrier)
  return notice && <p className={NOTICE_CLASS}>{notice}</p>
}

function CarrierControls({ carrier, canManage }: { carrier: Carrier; canManage: boolean }) {
  const dispatch = useAppDispatch()
  const [status, setStatus] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  // Conectar e desconectar retiram da tela o botão usado: o foco vai ao título da seção.
  const [connectionChanges, setConnectionChanges] = useState(0)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const disconnection = useAction<ShippingError>()
  const connected = carrier.status === 'connected'

  useEffect(() => {
    if (connectionChanges > 0) titleRef.current?.focus()
  }, [connectionChanges])

  /** Sem resposta clara, a mudança pode ter valido: relê a situação, sem reenviar. */
  const refresh = useCallback(() => void dispatch(loadCarrier()), [dispatch])
  const clearStatus = useCallback(() => setStatus(''), [])

  const connectionChanged = (message: string) => {
    setReplacing(false)
    setStatus(message)
    setConnectionChanges((count) => count + 1)
  }

  async function handleDisconnect() {
    const result = await disconnection.run<void>(() => dispatch(disconnectCarrier()))
    if (!result.ok) {
      if (isAmbiguous(result.error)) refresh()
      return result.error && errorText(result.error, CARRIER_REASONS)
    }
    setDisconnecting(false)
    connectionChanged(CARRIER_DISCONNECTED)
    return null
  }

  return (
    <section className={CARRIER_CLASS} aria-label="SuperFrete">
      <h2 ref={titleRef} tabIndex={-1} className={SECTION_TITLE_CLASS}>
        SuperFrete
      </h2>
      <p className="text-sm text-ink-soft">
        Cota a entrega pelo endereço do cliente. Se o SuperFrete não puder cotar, a loja usa a
        tabela por região.
      </p>
      <p className="text-sm">
        Conexão: <strong>{connectionLabel(carrier)}</strong>
      </p>
      <CarrierNotice carrier={carrier} />
      {/* Região de status: continua no DOM quando vazia. */}
      <p className={CATALOG_STATUS_CLASS} role="status">
        {status}
      </p>
      {(!connected || replacing) && (
        <CarrierTokenForm
          canManage={canManage}
          keepsConnection={connected}
          onSubmit={clearStatus}
          onConnected={() => connectionChanged(CARRIER_CONNECTED)}
          onUncertain={refresh}
          onCancel={connected ? () => setReplacing(false) : undefined}
        />
      )}
      {carrier.status !== 'disconnected' && (
        <div className={ROW_ACTIONS_CLASS}>
          {connected && !replacing && (
            <button
              type="button"
              className={buttonClass()}
              disabled={!canManage}
              onClick={() => {
                clearStatus()
                setReplacing(true)
              }}
            >
              Trocar token
            </button>
          )}
          <button
            type="button"
            className={buttonClass()}
            disabled={!canManage}
            onClick={() => {
              clearStatus()
              setDisconnecting(true)
            }}
          >
            Desconectar…
          </button>
        </div>
      )}
      <CarrierSettingsForm
        carrier={carrier}
        canManage={canManage}
        onSubmit={clearStatus}
        onSaved={() => setStatus(CARRIER_SAVED)}
        onUncertain={refresh}
      />
      {disconnecting && (
        <ConfirmActionDialog
          title="Desconectar o SuperFrete?"
          description="A loja passa a usar só a tabela por região. O acesso não é removido no SuperFrete: remova-o também no painel do SuperFrete."
          confirmLabel="Desconectar"
          onConfirm={handleDisconnect}
          onClose={() => setDisconnecting(false)}
        />
      )}
    </section>
  )
}
