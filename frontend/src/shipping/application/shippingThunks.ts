import { catalogThunkCreator, settle } from '../../catalog/application/catalogThunk'
import type {
  ShippingError,
  ShippingSettings,
  ShippingSettingsInput,
} from '../domain/shippingSettings'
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
