/** Bolinha do tom; o contorno mantém visíveis os tons claros. O nome da cor fica sempre ao lado. */
export function ToneSwatch({ tone, large = false }: { tone: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-tone={tone}
      className={`inline-block shrink-0 rounded-full border border-faint ${large ? 'size-7' : 'size-3.5'}`}
      style={{ backgroundColor: tone }}
    />
  )
}
