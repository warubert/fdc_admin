// Rascunho × publicado (FR-004): o servidor não informa a diferença.
import type { StoreInformationView } from './storeInformation'

/** Forma canônica: chaves ordenadas, `undefined` como `null`, imagem só pelo `id`. */
export function canonical(value: unknown): string {
  return JSON.stringify(normalize(value))
}

function normalize(value: unknown): unknown {
  if (value === undefined || value === null) return null
  if (Array.isArray(value)) return value.map(normalize)
  if (typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  if ('contentType' in record && 'uploadedAt' in record) return record.id
  return Object.fromEntries(
    Object.keys(record)
      .sort()
      .map((key) => [key, normalize(record[key])]),
  )
}

export const sameContent = (a: unknown, b: unknown) => canonical(a) === canonical(b)

export function hasUnpublishedChanges(
  view: Pick<StoreInformationView, 'draft' | 'published'>,
): boolean {
  return view.draft !== null && !sameContent(view.draft, view.published)
}
