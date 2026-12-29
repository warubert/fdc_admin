// Instantes (data e hora) da API, exibidos no fuso do navegador (research R8 da etapa 20). O
// formatador é criado a cada chamada para acompanhar o fuso do ambiente.

function format(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

/** Segundos Unix → `"28/12/2026, 23:37"`. */
export function formatUnixDateTime(seconds: number): string {
  return format(new Date(seconds * 1000))
}

/** RFC 3339 → `"28/12/2026, 23:37"`; texto que não é data volta como veio. */
export function formatIsoDateTime(text: string): string {
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? text : format(date)
}
