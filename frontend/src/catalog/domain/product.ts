// Produto do catálogo. Sem dependência de React, Next, Redux ou HTTP.
import { parsePriceInput, toPriceInputValue } from './money'
import type { EntityPhoto } from '../../media/domain/entityPhoto'
import type { Amount, PriceInputError } from './price'

export type ProductStatus = 'draft' | 'active' | 'archived'

/** Limite da descrição depois de aparada (contrato do catálogo). */
export const DESCRIPTION_MAX_LENGTH = 2000

export const MAX_PACKAGE_WEIGHT_GRAMS = 30_000
export const MAX_PACKAGE_SIDE_CM = 200

/** Peso e medidas do produto já embalado, valendo para todas as variantes (ADR-039). */
export interface ProductPackage {
  readonly weightGrams: number
  readonly heightCm: number
  readonly widthCm: number
  readonly lengthCm: number
}

export type PackageField = keyof ProductPackage
/** Como digitado; os quatro em branco → produto sem medidas. */
export type PackageDraft = Readonly<Record<PackageField, string>>
export type PackageFieldError = 'required' | 'not_integer' | 'out_of_range'
export type PackageErrors = Partial<Readonly<Record<PackageField, PackageFieldError>>>

/** Produto como devolvido pela API (data-model.md → Product). */
export interface Product {
  readonly id: string
  readonly name: string
  /** Único por loja entre produtos; gerado se omitido; estável ao renomear (ADR-004). */
  readonly slug: string
  readonly description: string | null
  /** Preço do produto, usado pelas variantes sem preço próprio; `null` sem preço. */
  readonly price: Amount | null
  readonly status: ProductStatus
  /** Só variantes ativas (`variant_count` no contrato). */
  readonly activeVariantCount: number
  /** Foto opcional do produto (R8); `null` sem foto. */
  readonly photo: EntityPhoto | null
  /** O checkout pede a altura de quem vai usar a peça (ADR-034). */
  readonly requiresHeight: boolean
  /** `null` sem medidas: o carrinho com este produto usa a tabela de frete por região. */
  readonly package: ProductPackage | null
}

/** Rascunho do formulário de criação ou edição; o preço fica como digitado (formato brasileiro). */
export interface ProductDraft {
  readonly name: string
  readonly slug: string
  readonly description: string
  readonly price: string
  readonly requiresHeight: boolean
  readonly package: PackageDraft
}

/**
 * Dados enviados à API. `slug: null` → o servidor gera (criação) ou mantém (edição). O `PUT`
 * substitui tudo: `description` e `price` nulos são limpos e `requiresHeight` ausente vira
 * `true`, por isso ele vai sempre. `package` ausente apaga as medidas: também vai sempre.
 */
export interface ProductInput {
  readonly name: string
  readonly slug: string | null
  readonly description: string | null
  readonly price: Amount | null
  readonly requiresHeight: boolean
  readonly package: ProductPackage | null
}

/** Mudança de estado oferecida; `reactivate` usa a mesma operação de `activate`. */
export type ProductTransition = 'activate' | 'archive' | 'reactivate'

export interface ProductDraftErrors {
  readonly name?: 'required'
  readonly description?: 'too_long'
  /** Preço em branco é aceito (sem preço); `required` nunca aparece aqui. */
  readonly price?: Exclude<PriceInputError, 'required'>
  /** Só os campos com erro; `required` quando outro campo das medidas foi preenchido. */
  readonly package?: PackageErrors
}

const blankToNull = (value: string) => (value.trim() === '' ? null : value)

/** Preço opcional: em branco → `null`; senão o valor do contrato ou o motivo da recusa. */
export function parseOptionalPrice(
  text: string,
):
  { ok: true; amount: Amount | null } | { ok: false; error: Exclude<PriceInputError, 'required'> } {
  if (text.trim() === '') return { ok: true, amount: null }
  const result = parsePriceInput(text)
  if (result.ok) return result
  return { ok: false, error: result.error === 'required' ? 'invalid' : result.error }
}

export const PACKAGE_FIELDS: readonly PackageField[] = [
  'weightGrams',
  'heightCm',
  'widthCm',
  'lengthCm',
]

export const EMPTY_PACKAGE_DRAFT: PackageDraft = {
  weightGrams: '',
  heightCm: '',
  widthCm: '',
  lengthCm: '',
}

export const packageFieldMax = (field: PackageField) =>
  field === 'weightGrams' ? MAX_PACKAGE_WEIGHT_GRAMS : MAX_PACKAGE_SIDE_CM

const isPackageBlank = (draft: PackageDraft) =>
  PACKAGE_FIELDS.every((field) => draft[field].trim() === '')

function packageFieldError(field: PackageField, text: string): PackageFieldError | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return 'required'
  if (!/^-?\d+$/.test(trimmed)) return 'not_integer'
  const value = Number(trimmed)
  return value < 1 || value > packageFieldMax(field) ? 'out_of_range' : undefined
}

/** Os quatro campos ou nenhum. */
export function validatePackageDraft(draft: PackageDraft): PackageErrors {
  if (isPackageBlank(draft)) return {}
  return Object.fromEntries(
    PACKAGE_FIELDS.flatMap((field) => {
      const error = packageFieldError(field, draft[field])
      return error ? [[field, error]] : []
    }),
  )
}

/** Medidas já validadas. */
const packageOf = (draft: PackageDraft): ProductPackage | null =>
  isPackageBlank(draft)
    ? null
    : {
        weightGrams: Number(draft.weightGrams),
        heightCm: Number(draft.heightCm),
        widthCm: Number(draft.widthCm),
        lengthCm: Number(draft.lengthCm),
      }

const packageDraftFrom = (value: ProductPackage | null): PackageDraft =>
  value === null
    ? EMPTY_PACKAGE_DRAFT
    : {
        weightGrams: String(value.weightGrams),
        heightCm: String(value.heightCm),
        widthCm: String(value.widthCm),
        lengthCm: String(value.lengthCm),
      }

/** `"300 g, 4 × 25 × 30 cm"` (altura × largura × comprimento). */
export const formatPackage = (value: ProductPackage) =>
  `${value.weightGrams} g, ${value.heightCm} × ${value.widthCm} × ${value.lengthCm} cm`

export function validateProductDraft(draft: ProductDraft): ProductDraftErrors {
  const packageErrors = validatePackageDraft(draft.package)
  const price = parseOptionalPrice(draft.price)
  return {
    ...(draft.name.trim() === '' && { name: 'required' as const }),
    ...(draft.description.trim().length > DESCRIPTION_MAX_LENGTH && {
      description: 'too_long' as const,
    }),
    ...(!price.ok && { price: price.error }),
    ...(Object.keys(packageErrors).length > 0 && { package: packageErrors }),
  }
}

export function hasProductDraftErrors(errors: ProductDraftErrors): boolean {
  return Object.keys(errors).length > 0
}

/** Preço já validado; um texto inválido vira `null` (a validação vem antes). */
const priceOf = (text: string) => {
  const price = parseOptionalPrice(text)
  return price.ok ? price.amount : null
}

export function toCreateProductInput(draft: ProductDraft): ProductInput {
  return {
    name: draft.name,
    slug: blankToNull(draft.slug),
    description: blankToNull(draft.description),
    price: priceOf(draft.price),
    requiresHeight: draft.requiresHeight,
    package: packageOf(draft.package),
  }
}

/** Slug em branco ou igual ao original vira `null`; o resto vai sempre. */
export function toUpdateProductInput(draft: ProductDraft, original: Product): ProductInput {
  const slug = blankToNull(draft.slug)
  return { ...toCreateProductInput(draft), slug: slug === original.slug ? null : slug }
}

export function draftFromProduct(product: Product): ProductDraft {
  return {
    name: product.name,
    slug: product.slug,
    description: product.description ?? '',
    price: product.price === null ? '' : toPriceInputValue(product.price),
    requiresHeight: product.requiresHeight,
    package: packageDraftFrom(product.package),
  }
}

export function isProductDraftDirty(draft: ProductDraft, baseline: ProductDraft): boolean {
  return (
    draft.name !== baseline.name ||
    draft.slug !== baseline.slug ||
    draft.description !== baseline.description ||
    draft.price !== baseline.price ||
    draft.requiresHeight !== baseline.requiresHeight ||
    PACKAGE_FIELDS.some((field) => draft.package[field] !== baseline.package[field])
  )
}

const TRANSITIONS: Record<ProductStatus, readonly ProductTransition[]> = {
  draft: ['activate', 'archive'],
  active: ['archive'],
  archived: ['reactivate'],
}

/** Ações de estado oferecidas; só orientam, a decisão é do servidor. */
export function productTransitions(status: ProductStatus): ProductTransition[] {
  return [...TRANSITIONS[status]]
}

/** Orientação de variante ativa obrigatória; não bloqueia a confirmação (FR-018). */
export function needsActiveVariantHint(product: Product, transition: ProductTransition): boolean {
  return transition !== 'archive' && product.activeVariantCount === 0
}

const STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Rascunho',
  active: 'Ativo',
  archived: 'Arquivado',
}

export function productStatusLabel(status: ProductStatus): string {
  return STATUS_LABELS[status]
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Id do endereço com formato de UUID; outro valor não é consultado (research R9). */
export function isProductId(value: string): boolean {
  return UUID.test(value)
}
