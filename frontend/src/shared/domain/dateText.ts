// Datas (sem hora) exibidas por manipulação de texto, sem `Date`: evita mudar o dia por fuso
// (research R15).

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** `"2026-12-21"` → `"21/12/2026"`; texto que não é data volta como veio. */
export function formatDateText(text: string): string {
  const match = DATE.exec(text)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : text
}
