// Textos dos indicadores (research R8 e R9). Nenhum sugere dinheiro recebido (ADR-035).
import type { SalesMetricsError } from '../domain/salesMetrics'

export const METRICS_NOTICE =
  'Venda é pedido confirmado, expedido ou não. O dia do pedido é o da criação. O pagamento é feito fora da plataforma: estes números não indicam dinheiro recebido.'

export function metricsErrorMessage(error: SalesMetricsError, waitingSeconds = 0): string {
  if (error.retryAfterSeconds !== undefined) {
    const seconds = waitingSeconds || error.retryAfterSeconds
    return `Muitas requisições. Tente de novo em ${seconds} s.`
  }
  if (error.kind === 'validation') return 'O período foi recusado pelo servidor. Confira as datas.'
  if (error.kind === 'unavailable') return 'Serviço indisponível. Tente de novo.'
  if (error.kind === 'network') return 'Não foi possível conectar ao servidor. Tente de novo.'
  return 'Ocorreu um erro inesperado.'
}
