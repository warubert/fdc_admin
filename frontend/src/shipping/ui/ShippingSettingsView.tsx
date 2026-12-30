import { SECTION_TITLE_CLASS } from '../../catalog/ui/catalogStyles'
import { formatBrl } from '../../catalog/domain/money'
import { formatPostalCode } from '../domain/postalCode'
import type { ShippingSettings } from '../domain/shippingSettings'
import { useAppSelector } from '../../store/hooks'
import { selectIsCarrierInUse } from '../state/shippingSelectors'
import { NO_REGIONS, NO_REGIONS_WITH_CARRIER, transitLabel } from './shippingMessages'
import { REGION_CLASS, VIEW_LIST_CLASS, VIEW_METHOD_CLASS } from './shippingStyles'

/** Configuração somente para leitura. */
export function ShippingSettingsView({ settings }: { settings: ShippingSettings }) {
  const carrierInUse = useAppSelector(selectIsCarrierInUse)
  return (
    <div className="mt-6 flex max-w-160 flex-col gap-3">
      <p className="text-sm">Dias de preparo: {settings.preparationDays}</p>
      {settings.regions.length === 0 ? (
        <p className="text-sm text-ink-soft">
          {carrierInUse ? NO_REGIONS_WITH_CARRIER : NO_REGIONS}
        </p>
      ) : (
        <ul className={VIEW_LIST_CLASS}>
          {settings.regions.map((region) => (
            <li key={region.name} className={REGION_CLASS}>
              <h2 className={`${SECTION_TITLE_CLASS} wrap-anywhere`}>{region.name}</h2>
              <p className="text-sm text-ink-soft">
                CEP {formatPostalCode(region.postalCodeStart)} a{' '}
                {formatPostalCode(region.postalCodeEnd)}
              </p>
              <ul className="flex flex-col gap-2">
                {region.methods.map((method) => (
                  <li key={method.code} className={VIEW_METHOD_CLASS}>
                    <span className="font-bold">{method.name}</span>
                    <span>{formatBrl(method.fee)}</span>
                    <span>
                      {method.freeShippingMinSubtotal === null
                        ? 'Sem frete grátis'
                        : `Frete grátis a partir de ${formatBrl(method.freeShippingMinSubtotal)}`}
                    </span>
                    <span>{transitLabel(method.transitMinDays, method.transitMaxDays)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
