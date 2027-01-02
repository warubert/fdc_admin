'use client'

import { useState, type KeyboardEvent } from 'react'
import { chartScale, labelStep, type ChartScale } from '../domain/chartScale'
import { MetricsSection } from './MetricsSection'

export interface ChartPoint {
  readonly key: string
  /** Rótulo curto do eixo. */
  readonly label: string
  /** Nome por extenso, na dica. */
  readonly title: string
  /** Em unidades inteiras, só para o desenho; `null` quando o valor é desconhecido. */
  readonly value: number | null
  /** O valor como se lê na dica. */
  readonly text: string
}

export interface ColumnChartProps {
  title: string
  points: readonly ChartPoint[]
  formatTick: (value: number) => string
  /** Escala comum a gráficos que se comparam; por padrão, a dos próprios valores. */
  scale?: ChartScale
}

/** A dica acompanha a coluna sem sair do gráfico. */
function tooltipPlace(index: number, count: number) {
  const center = ((index + 0.5) / count) * 100
  if (center < 30) return { left: `${center}%` }
  if (center > 70) return { right: `${100 - center}%` }
  return { left: `${center}%`, transform: 'translateX(-50%)' }
}

/**
 * Colunas de uma só série. Os valores também estão na tabela da tela: o gráfico é um desenho, com
 * a dica ao passar o ponteiro, ao tocar ou pelas setas do teclado.
 */
export function ColumnChart({ title, points, formatTick, scale }: ColumnChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const { min, max, ticks } = scale ?? chartScale(points.map(({ value }) => value ?? 0))
  const at = (value: number) => ((value - min) / (max - min)) * 100
  const last = points.length - 1
  const step = labelStep(points.map(({ label }) => label))
  const shown = active === null ? undefined : points[active]

  const move = (event: KeyboardEvent) => {
    const current = active ?? 0
    const next = {
      ArrowRight: Math.min(last, current + 1),
      ArrowLeft: Math.max(0, current - 1),
      Home: 0,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
  }

  return (
    <MetricsSection title={title}>
      <div
        className="flex gap-2 rounded-lg border border-line bg-white px-3 pt-5 pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        role="group"
        aria-label={`${title}: gráfico. Use as setas para ler os valores.`}
        tabIndex={0}
        onFocus={() => setActive((current) => current ?? 0)}
        onBlur={() => setActive(null)}
        onKeyDown={move}
      >
        <div
          className="relative h-44 w-15 shrink-0 text-right text-[11px] text-muted tabular-nums"
          aria-hidden="true"
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 whitespace-nowrap"
              style={{ bottom: `${at(tick)}%` }}
            >
              {formatTick(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-44">
            {ticks.map((tick) => (
              <div
                key={tick}
                className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-line-strong' : 'border-line'}`}
                style={{ bottom: `${at(tick)}%` }}
              />
            ))}
            <div className="absolute inset-0 flex" onPointerLeave={() => setActive(null)}>
              {points.map(({ key, value }, index) => (
                <div
                  key={key}
                  data-column
                  className="relative min-w-0 flex-1"
                  onPointerEnter={() => setActive(index)}
                >
                  {value !== null && value !== 0 && (
                    <div
                      data-bar
                      className={`absolute inset-x-px mx-auto max-w-6 ${value > 0 ? 'rounded-t-sm' : 'rounded-b-sm'} ${index === active ? 'bg-brand-mark' : 'bg-brand'}`}
                      // Posição e altura são dados, por isso vão em `style`.
                      style={{
                        bottom: `${at(Math.min(0, value))}%`,
                        height: `${at(Math.max(0, value)) - at(Math.min(0, value))}%`,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
            {shown && active !== null && (
              <div
                data-testid="chart-tooltip"
                className="pointer-events-none absolute -top-3 z-10 flex flex-col rounded-md border border-line-strong bg-white px-2.5 py-1.5 text-xs whitespace-nowrap shadow-sm"
                style={tooltipPlace(active, points.length)}
                aria-live="polite"
              >
                <strong className="text-sm text-ink">{shown.text}</strong>
                <span className="text-ink-soft">{shown.title}</span>
              </div>
            )}
          </div>
          <div className="mt-1.5 flex text-[11px] text-muted" aria-hidden="true">
            {points.map(({ key, label }, index) => (
              <span key={key} className="flex min-w-0 flex-1 justify-center">
                {index % step === 0 && <span className="whitespace-nowrap">{label}</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </MetricsSection>
  )
}
