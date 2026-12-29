// Ordem de listas reordenáveis (research R10). Sem dependência de UI.

/** Move o item de `from` para `to`; índices inválidos mantêm a lista. */
export function moveItem<T>(ids: readonly T[], from: number, to: number): T[] {
  const next = [...ids]
  const valid = (index: number) => Number.isInteger(index) && index >= 0 && index < ids.length
  if (!valid(from) || !valid(to)) return next
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}
