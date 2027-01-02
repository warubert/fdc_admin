// Textos dos indicadores (research R8 e R9). Nenhum sugere dinheiro recebido (ADR-035).
import type { SalesMetricsError } from '../domain/salesMetrics'

export const METRICS_NOTICE =
  'Venda é pedido confirmado, expedido ou não. O dia do pedido é o da criação. O pagamento é feito fora da plataforma: estes números não indicam dinheiro recebido.'

/** Complemento para quem vê custos (ADR-042). */
export const PROFIT_NOTICE =
  'O lucro é uma estimativa com o custo de cada peça no dia da venda: não desconta taxas de pagamento, impostos nem o custo real do frete.'

/** O que ficou fora de custos e lucro, e como resolver nas próximas vendas. */
export function missingCostNotice(units: number): string {
  const sold =
    units === 1
      ? '1 peça vendida não tem custo guardado e fica'
      : `${units} peças vendidas não têm custo guardado e ficam`
  return `${sold} fora de custos, lucro e margem. O custo é guardado no momento da venda: cadastre-o na página da variante, em Produtos, para as próximas vendas entrarem na conta.`
}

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
