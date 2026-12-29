// Apenas para testes: porta falsa configurável por resposta, com registro dos argumentos.
type Responder = unknown

export interface FakeControls<G> {
  calls: Record<keyof G, unknown[][]>
  /** Resposta fixa, promessa, ou função dos argumentos da chamada. */
  respond(method: keyof G, responder: Responder): void
}

export function createFake<G>(defaults: Record<keyof G, Responder>): G & FakeControls<G> {
  const current = { ...defaults }
  const calls = {} as Record<keyof G, unknown[][]>
  const fake = {
    calls,
    respond(method: keyof G, responder: Responder) {
      current[method] = responder
    },
  } as Record<string, unknown>
  for (const method of Object.keys(defaults) as (keyof G & string)[]) {
    calls[method] = []
    fake[method] = (...args: unknown[]) => {
      calls[method].push(args)
      const responder = current[method]
      return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
    }
  }
  return fake as G & FakeControls<G>
}
