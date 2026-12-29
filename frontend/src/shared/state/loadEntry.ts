// Estado de uma leitura: só a resposta do último pedido vale.
export type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

export interface LoadEntry<E> {
  status: LoadStatus
  error: E | null
  requestId: string | null
}

export const idleEntry = { status: 'idle', error: null, requestId: null } as const

export function startLoad<E>(entry: LoadEntry<E>, requestId: string) {
  entry.status = 'loading'
  entry.error = null
  entry.requestId = requestId
}

/** `true` quando a resposta é a do pedido atual; marca a leitura como concluída. */
export function finishLoad<E>(entry: LoadEntry<E>, meta: { requestId: string }): boolean {
  if (entry.requestId !== meta.requestId) return false
  entry.status = 'ready'
  return true
}

export function failLoad<E>(
  entry: LoadEntry<E>,
  meta: { requestId: string; discarded?: boolean },
  error: E | undefined,
) {
  if (entry.requestId !== meta.requestId || meta.discarded) return
  entry.status = 'failed'
  entry.error = error ?? ({ kind: 'unexpected' } as E)
}
