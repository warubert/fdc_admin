import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import { gatewayThunks } from '../../shared/application/gatewayThunk'
import type {
  ShippingError,
  ShippingSettings,
  ShippingSettingsInput,
} from '../domain/shippingSettings'
import type { Carrier, CarrierSettingsInput } from '../domain/carrier'
import type { ShippingDeps } from './ports'

// A consulta usa o sinal do escopo de requisições; a gravação não recebe sinal e nunca é
// repetida.

const createShippingThunk = catalogThunkCreator<ShippingDeps, ShippingError>()

const DISCARDED: ShippingError = { kind: 'unexpected' }

export const loadShippingSettings = createShippingThunk<ShippingSettings, void>(
  'shipping/load',
  async (_, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<ShippingSettings, ShippingError>(tools, () =>
      extra.shippingGateway.getSettings(extra.requestScope.signal()),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const saveShippingSettings = createShippingThunk<ShippingSettings, ShippingSettingsInput>(
  'shipping/save',
  async (input, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle<ShippingSettings, ShippingError>(tools, () =>
      extra.shippingGateway.replaceSettings(input),
    )
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

const carrierThunk = gatewayThunks<ShippingDeps, ShippingError>()

export const loadCarrier = carrierThunk<Carrier>('shipping/loadCarrier', (extra) =>
  extra.shippingGateway.getCarrier(extra.requestScope.signal()),
)

export const saveCarrier = carrierThunk<Carrier, CarrierSettingsInput>(
  'shipping/saveCarrier',
  (extra, input) => extra.shippingGateway.replaceCarrier(input),
)

/**
 * O token vai numa função, como a senha do login: `meta.arg` aparece nas ações e nas DevTools, e
 * o valor não pode ficar lá.
 */
export const connectCarrier = carrierThunk<Carrier, { readonly token: () => string }>(
  'shipping/connectCarrier',
  (extra, { token }) => extra.shippingGateway.connectCarrier(token()),
)

export const disconnectCarrier = carrierThunk<void>('shipping/disconnectCarrier', (extra) =>
  extra.shippingGateway.disconnectCarrier(),
)
