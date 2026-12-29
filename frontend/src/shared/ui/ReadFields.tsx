/** Rótulo e valor em leitura; vazio aparece como "—". */
export function ReadFields({
  fields,
}: {
  fields: readonly (readonly [label: string, value: string | null])[]
}) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[minmax(0,max-content)_minmax(0,1fr)]">
      {fields.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-ink-soft">{label}</dt>
          <dd className="wrap-anywhere whitespace-pre-wrap">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
