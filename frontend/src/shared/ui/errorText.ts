// Mensagens comuns por tipo de erro e por motivo (contracts/ui-routes.md).
import type { GatewayError } from '../application/gatewayThunk'

export type ReasonMessages = Readonly<Record<string, string>>

const BY_KIND: Readonly<Record<string, string>> = {
  unauthorized: 'Sua sessão terminou. Entre novamente.',
  forbidden: 'Você não tem permissão para esta ação.',
  not_found: 'O item não foi encontrado. Atualize a tela.',
  conflict: 'O estado mudou enquanto você trabalhava. Atualize e tente de novo.',
  validation: 'O servidor recusou os dados. Revise os campos.',
  unavailable: 'Serviço indisponível. Tente de novo em instantes.',
  network: 'Não foi possível falar com o servidor. Verifique a conexão.',
  unexpected: 'Não foi possível concluir. Tente novamente.',
}

export function errorText(
  error: GatewayError & { readonly reason?: string },
  reasons: ReasonMessages = {},
  waitingSeconds = 0,
): string {
  if (error.retryAfterSeconds !== undefined) {
    const seconds = waitingSeconds || error.retryAfterSeconds
    return `Muitas requisições. Tente de novo em ${seconds} s.`
  }
  return (error.reason && reasons[error.reason]) || BY_KIND[error.kind] || BY_KIND.unexpected
}
