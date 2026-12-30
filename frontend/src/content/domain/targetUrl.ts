/** Destino de banner e da faixa de aviso: `https://` ou caminho da loja; vazio é aceito. */
export function targetUrlError(value: string): string | undefined {
  const url = value.trim()
  const valid = url.length <= 2048 && (url.startsWith('https://') || /^\/(?!\/)/.test(url))
  return !url || valid
    ? undefined
    : 'Use um endereço https:// ou um caminho começando com uma única /.'
}
