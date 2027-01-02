// Escala dos gráficos de colunas, em unidades inteiras (pedidos ou centavos). Só para o desenho.

export interface ChartScale {
  readonly min: number
  readonly max: number
  readonly ticks: readonly number[]
}

const INTERVALS = 4

/** Passo 1, 2 ou 5 × 10ⁿ com no máximo quatro intervalos; o zero sempre entra. */
export function chartScale(values: readonly number[]): ChartScale {
  const highest = Math.max(0, ...values)
  const lowest = Math.min(0, ...values)
  if (highest === lowest) return { min: 0, max: 1, ticks: [0] }
  const raw = (highest - lowest) / INTERVALS
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((unit) => unit * magnitude).find((s) => s >= raw)!,
  )
  const first = Math.floor(lowest / step)
  const last = Math.ceil(highest / step)
  return {
    min: first * step,
    max: last * step,
    ticks: Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step),
  }
}

/** De quantos em quantos rótulos mostrar para caberem numa tela pequena. */
export function labelStep(labels: readonly string[]): number {
  const longest = Math.max(0, ...labels.map((label) => label.length))
  return Math.max(1, Math.ceil(labels.length / (longest <= 3 ? 12 : 7)))
}
