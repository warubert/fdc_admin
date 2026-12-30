// Apenas para testes: gateway de frete configurável por resposta, com registro de chamadas.
import type { Carrier, CarrierSettingsInput } from '../../domain/carrier'
import type {
  ShippingError,
  ShippingMethod,
  ShippingRegion,
  ShippingSettings,
  ShippingSettingsInput,
} from '../../domain/shippingSettings'
import type { Result, ShippingGateway } from '../ports'

type Responder<A extends unknown[], T> =
  | Result<T, ShippingError>
  | Promise<Result<T, ShippingError>>
  | ((...args: A) => Result<T, ShippingError> | Promise<Result<T, ShippingError>>)

export interface FakeShippingResponses {
  getSettings: Responder<[], ShippingSettings>
  replaceSettings: Responder<[ShippingSettingsInput], ShippingSettings>
  getCarrier: Responder<[], Carrier>
  replaceCarrier: Responder<[CarrierSettingsInput], Carrier>
  connectCarrier: Responder<[string], Carrier>
  disconnectCarrier: Responder<[], void>
}

export interface FakeShippingGateway extends ShippingGateway {
  calls: {
    getSettings: (AbortSignal | undefined)[]
    replaceSettings: ShippingSettingsInput[]
    getCarrier: (AbortSignal | undefined)[]
    replaceCarrier: CarrierSettingsInput[]
    connectCarrier: string[]
    disconnectCarrier: number
  }
  respond<K extends keyof FakeShippingResponses>(
    method: K,
    responder: FakeShippingResponses[K],
  ): void
}

export const shippingOk = <T>(value: T): Result<T, ShippingError> => ({ ok: true, value })
export const shippingFail = (
  kind: ShippingError['kind'],
  reason?: ShippingError['reason'],
): Result<never, ShippingError> => ({
  ok: false,
  error: reason ? { kind, reason } : { kind },
})

export function method(overrides: Partial<ShippingMethod> = {}): ShippingMethod {
  return {
    code: '1',
    name: 'Padrão',
    fee: '15.00',
    freeShippingMinSubtotal: null,
    transitMinDays: 2,
    transitMaxDays: 4,
    ...overrides,
  }
}

export function region(overrides: Partial<ShippingRegion> = {}): ShippingRegion {
  return {
    name: 'Capital',
    postalCodeStart: '01000000',
    postalCodeEnd: '01999999',
    methods: [method()],
    ...overrides,
  }
}

export function settings(overrides: Partial<ShippingSettings> = {}): ShippingSettings {
  return {
    version: 1,
    preparationDays: 2,
    regions: [region()],
    updatedAt: '2026-12-29T02:37:57Z',
    updatedByUserId: 'user-1',
    ...overrides,
  }
}

export function carrier(overrides: Partial<Carrier> = {}): Carrier {
  return {
    available: true,
    enabled: true,
    originPostalCode: '50000123',
    freeShippingMinSubtotal: '400.00',
    status: 'connected',
    connectedAt: '2026-12-30T15:00:00Z',
    ...overrides,
  }
}

/** Loja que nunca salvou o frete. */
export const neverSaved = () =>
  settings({ version: 0, preparationDays: 0, regions: [], updatedAt: null, updatedByUserId: null })

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

export function createFakeShippingGateway(
  responses: Partial<FakeShippingResponses> = {},
): FakeShippingGateway {
  const current: FakeShippingResponses = {
    getSettings: shippingOk(settings()),
    replaceSettings: shippingOk(settings({ version: 2 })),
    // Plataforma sem SuperFrete: a seção fica escondida para quem testa só a tabela.
    getCarrier: shippingOk(carrier({ available: false, enabled: false, status: 'disconnected' })),
    replaceCarrier: shippingOk(carrier()),
    connectCarrier: shippingOk(carrier()),
    disconnectCarrier: shippingOk(undefined),
    ...responses,
  }
  const calls: FakeShippingGateway['calls'] = {
    getSettings: [],
    replaceSettings: [],
    getCarrier: [],
    replaceCarrier: [],
    connectCarrier: [],
    disconnectCarrier: 0,
  }

  return {
    calls,
    respond(name, responder) {
      current[name] = responder
    },
    getSettings(signal) {
      calls.getSettings.push(signal)
      return run(current.getSettings, [])
    },
    replaceSettings(input) {
      calls.replaceSettings.push(input)
      return run(current.replaceSettings, [input])
    },
    getCarrier(signal) {
      calls.getCarrier.push(signal)
      return run(current.getCarrier, [])
    },
    replaceCarrier(input) {
      calls.replaceCarrier.push(input)
      return run(current.replaceCarrier, [input])
    },
    connectCarrier(token) {
      calls.connectCarrier.push(token)
      return run(current.connectCarrier, [token])
    },
    disconnectCarrier() {
      calls.disconnectCarrier += 1
      return run(current.disconnectCarrier, [])
    },
  }
}
