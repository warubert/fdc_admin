// Dinheiro em centavos inteiros, para somar e desenhar sem ponto flutuante.

/** `"123.45"` → `12345n`; o texto já foi validado no gateway. */
export const toCents = (money: string) => BigInt(money.replace('.', ''))

/** `-5n` → `"-0.05"`. */
export function fromCents(cents: bigint): string {
  const negative = cents < BigInt(0)
  const digits = String(negative ? -cents : cents).padStart(3, '0')
  return `${negative ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`
}
