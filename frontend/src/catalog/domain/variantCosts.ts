// Ficha de custos da variante: materiais, mão de obra, máquina e perda. O backend calcula o custo
// total e a margem; aqui só há validação de entrada e formatação de texto (Princípio V).
import { parseDecimalInput, type DecimalInputError } from '../../shared/domain/decimalInput'
import {
  parseMaterialQuantityInput,
  type MaterialQuantityError,
} from '../../materials/domain/materialQuantity'
import { parsePriceInput, toPriceInputValue } from './money'
import type { Amount, PriceInputError } from './price'

/** Linha da ficha como o servidor a devolve; nomes e custos podem faltar (`null`). */
export interface VariantCostLine {
  readonly materialId: string
  readonly materialName: string | null
  readonly baseUnit: string | null
  /** Quantidade na unidade-base, texto exato (até seis casas). */
  readonly quantity: string
  /** BRL por unidade-base, seis casas; `null` quando o material não tem custo. */
  readonly unitCost: string | null
  /** Custo da linha, duas casas; `null` sem custo unitário. */
  readonly cost: Amount | null
}

/** Ficha e custo calculado pelo servidor. Totais e margem são `null` com material sem custo. */
export interface VariantCosts {
  readonly variantId: string
  readonly lines: readonly VariantCostLine[]
  readonly laborCost: Amount
  readonly machineCost: Amount
  readonly lossPercent: string
  readonly materialsCost: Amount | null
  readonly lossCost: Amount | null
  readonly totalCost: Amount | null
  readonly effectivePrice: Amount | null
  /** Pode ser negativa (`"-5.30"`). */
  readonly margin: string | null
  /** `null` sem preço ou com material sem custo. */
  readonly marginPercent: string | null
  /** Ids dos materiais da ficha sem custo unitário. */
  readonly materialsWithoutCost: readonly string[]
}

/** Pedido do `PUT`: substitui a ficha inteira, na ordem das linhas. */
export interface VariantCostInput {
  readonly materials: readonly { readonly materialId: string; readonly quantity: string }[]
  readonly laborCost: Amount
  readonly machineCost: Amount
  readonly lossPercent: string
}

export interface VariantCostDraftLine {
  readonly materialId: string
  readonly materialName: string | null
  readonly baseUnit: string | null
  readonly quantityText: string
}

/** Estado local do formulário da ficha. */
export interface VariantCostDraft {
  readonly lines: readonly VariantCostDraftLine[]
  readonly laborText: string
  readonly machineText: string
  readonly lossText: string
}

export type CostQuantityError = MaterialQuantityError | 'duplicate'
export type LossPercentError = Exclude<DecimalInputError, 'ambiguous_dot'> | 'above_100'

export interface VariantCostDraftErrors {
  /** Erro da quantidade por material. */
  readonly lines?: Readonly<Record<string, CostQuantityError>>
  readonly labor?: PriceInputError
  readonly machine?: PriceInputError
  readonly loss?: LossPercentError
}

export type VariantCostValidation =
  | { readonly ok: true; readonly input: VariantCostInput }
  | { readonly ok: false; readonly errors: VariantCostDraftErrors }

/** Material escolhido para uma nova linha. */
export interface CostMaterialOption {
  readonly id: string
  readonly name: string
  readonly baseUnit: string
}

const MAX_QUANTITY_INTEGER = '1000000000'

/** Compara só pelo texto: `true` quando o decimal passa de `limit` (inteiro sem zeros à esquerda). */
function exceeds(amount: string, limit: string): boolean {
  const [integer, fraction = ''] = amount.split('.')
  const digits = integer.replace(/^0+(?=\d)/, '')
  if (digits.length !== limit.length) return digits.length > limit.length
  if (digits !== limit) return digits > limit
  return /[1-9]/.test(fraction)
}

const toInputValue = (value: string) => value.replace('.', ',')

export function draftFromCosts(costs: VariantCosts): VariantCostDraft {
  return {
    lines: costs.lines.map((line) => ({
      materialId: line.materialId,
      materialName: line.materialName,
      baseUnit: line.baseUnit,
      quantityText: toInputValue(line.quantity),
    })),
    laborText: toPriceInputValue(costs.laborCost),
    machineText: toPriceInputValue(costs.machineCost),
    lossText: toInputValue(costs.lossPercent),
  }
}

export type LossPercentResult =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: LossPercentError }

/** Perda de 0 a 100, até duas casas; com milhar ambíguo o ponto é tratado como milhar. */
export function parseLossPercentInput(text: string): LossPercentResult {
  const parsed = parseDecimalInput(text.replace('%', ''), {
    maxFractionDigits: 2,
    dotThreeDigits: 'thousands',
  })
  if (!parsed.ok) {
    return { ok: false, error: parsed.error === 'ambiguous_dot' ? 'invalid' : parsed.error }
  }
  if (exceeds(parsed.amount, '100')) return { ok: false, error: 'above_100' }
  return { ok: true, value: parsed.amount }
}

function parseLine(line: VariantCostDraftLine) {
  const parsed = parseMaterialQuantityInput(line.quantityText, { sign: 'positive' })
  if (parsed.ok && exceeds(parsed.quantity, MAX_QUANTITY_INTEGER)) {
    return { ok: false as const, error: 'too_large' as const }
  }
  return parsed
}

export function validateCostDraft(draft: VariantCostDraft): VariantCostValidation {
  const lines: Record<string, CostQuantityError> = {}
  const materials: { materialId: string; quantity: string }[] = []
  const seen = new Set<string>()
  for (const line of draft.lines) {
    if (seen.has(line.materialId)) {
      lines[line.materialId] = 'duplicate'
      continue
    }
    seen.add(line.materialId)
    const parsed = parseLine(line)
    if (parsed.ok) materials.push({ materialId: line.materialId, quantity: parsed.quantity })
    else lines[line.materialId] = parsed.error
  }
  const labor = parsePriceInput(draft.laborText)
  const machine = parsePriceInput(draft.machineText)
  const loss = parseLossPercentInput(draft.lossText)
  const errors: { -readonly [K in keyof VariantCostDraftErrors]: VariantCostDraftErrors[K] } = {}
  if (Object.keys(lines).length > 0) errors.lines = lines
  if (!labor.ok) errors.labor = labor.error
  if (!machine.ok) errors.machine = machine.error
  if (!loss.ok) errors.loss = loss.error
  if (!labor.ok || !machine.ok || !loss.ok || errors.lines) return { ok: false, errors }
  return {
    ok: true,
    input: {
      materials,
      laborCost: labor.amount,
      machineCost: machine.amount,
      lossPercent: loss.value,
    },
  }
}

export const hasCostDraftErrors = (errors: VariantCostDraftErrors): boolean =>
  Object.keys(errors).length > 0

/** Nova linha ao fim; um material já presente não é repetido. */
export function addCostLine(
  draft: VariantCostDraft,
  material: CostMaterialOption,
): VariantCostDraft {
  if (draft.lines.some((line) => line.materialId === material.id)) return draft
  return {
    ...draft,
    lines: [
      ...draft.lines,
      {
        materialId: material.id,
        materialName: material.name,
        baseUnit: material.baseUnit,
        quantityText: '',
      },
    ],
  }
}

export function removeCostLine(draft: VariantCostDraft, materialId: string): VariantCostDraft {
  return { ...draft, lines: draft.lines.filter((line) => line.materialId !== materialId) }
}

export function isCostDraftDirty(draft: VariantCostDraft, baseline: VariantCostDraft): boolean {
  return (
    draft.laborText !== baseline.laborText ||
    draft.machineText !== baseline.machineText ||
    draft.lossText !== baseline.lossText ||
    draft.lines.length !== baseline.lines.length ||
    draft.lines.some(
      (line, index) =>
        line.materialId !== baseline.lines[index].materialId ||
        line.quantityText !== baseline.lines[index].quantityText,
    )
  )
}

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

function splitSign(value: string): [string, string] {
  return value.startsWith('-') ? ['−', value.slice(1)] : ['', value]
}

/** `"-5.30"` → `"−R$ 5,30"` (sinal de menos U+2212). */
export function formatMargin(value: string): string {
  const [sign, body] = splitSign(value)
  const [integer, fraction = ''] = body.split('.')
  return `${sign}R$ ${group(integer)},${fraction.padEnd(2, '0')}`
}

/** `"46.38"` → `"46,38%"`; `"-12.50"` → `"−12,50%"`. */
export function formatPercent(value: string): string {
  const [sign, body] = splitSign(value)
  const [integer, fraction] = body.split('.')
  return `${sign}${group(integer)}${fraction === undefined ? '' : `,${fraction}`}%`
}
