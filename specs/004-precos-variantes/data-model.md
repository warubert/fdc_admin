# Data Model: Preços por variante (Etapa 6)

Tipos do domínio `frontend/src/pricing/`. Nenhum valor monetário é `number`.

## Domínio (`pricing/domain`)

### `Amount` (texto)

Texto decimal no formato do contrato: `^[0-9]+(\.[0-9]{1,2})?$`, não negativo, até duas casas.
Nunca convertido para número.

### `VariantPrice`

| Campo       | Tipo     | Regra                                     |
| ----------- | -------- | ----------------------------------------- |
| `variantId` | `string` | igual ao `variant_id` pedido              |
| `amount`    | `Amount` | validado pelo padrão do contrato          |
| `currency`  | `'BRL'`  | qualquer outra moeda → resposta inválida |

### `PriceInputError`

`'required' | 'negative' | 'invalid' | 'too_many_decimals' | 'too_large'` (regras em research R3).

### Funções puras (`pricing/domain/money.ts`)

| Função                      | Entrada → saída                                                       |
| --------------------------- | --------------------------------------------------------------------- |
| `parsePriceInput(text)`     | `{ ok: true, amount } \| { ok: false, error: PriceInputError }`       |
| `isAmount(value)`           | `unknown → boolean` (padrão do contrato)                              |
| `isZeroAmount(amount)`      | `"0"`, `"0.0"`, `"0.00"` → `true`                                     |
| `formatBrl(amount)`         | `"1234567.5"` → `"R$ 1.234.567,50"`                                   |
| `toPriceInputValue(amount)` | `"129.90"` → `"129,90"`                                               |

## Estado (`pricing/state/pricesSlice.ts`) — slice `prices`

```text
PricesState {
  entries: Record<variantId, PriceEntry>
}

PriceEntry =
  | { status: 'loading', requestId }
  | { status: 'priced', amount: Amount, requestId }
  | { status: 'missing', requestId }
  | { status: 'failed', error: CatalogError, requestId }
```

### Transições

| Ação                                   | Efeito                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------- |
| `loadVariantPrice.pending`             | `entries[v] = loading` com o `requestId`                                  |
| `loadVariantPrice.fulfilled` (preço)   | se o `requestId` confere → `priced`                                       |
| `loadVariantPrice.fulfilled` (`null`)  | se o `requestId` confere → `missing` (404 convertido no thunk, R4)        |
| `loadVariantPrice.rejected`            | se confere e não descartado → `failed`                                    |
| `setVariantPrice.fulfilled`            | `entries[v] = priced` com o valor enviado (requestId do `PUT`)            |
| `loadVariantPage.pending` (catálogo)   | `entries = {}` (troca de produto/página/recarga, FR-018)                  |
| `tenantContextReset`, `sessionEnded`   | `entries = {}` (FR-017)                                                   |

### Selectors (`pricing/state/priceSelectors.ts`)

- `selectPriceEntry(state, variantId)` → `PriceEntry | undefined` (indefinido = ainda não pedido,
  exibido como carregando).

## Portas e dependências (`pricing/application/ports.ts`)

```text
PriceGateway {
  get(variantId, signal?) → Promise<Result<VariantPrice>>      // nunca lança
  set(variantId, amount: Amount) → Promise<Result<void>>       // nunca lança
}
PricingDeps { priceGateway: PriceGateway; requestScope: RequestScope }
```

`Result` e `CatalogError` vêm de `catalog/application/ports.ts` e `catalog/domain/category.ts`.
`StoreDeps` em `store/store.ts` passa a incluir `PricingDeps`.

## Thunks (`pricing/application/priceThunks.ts`)

| Thunk                                    | Resultado                                                           |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `loadVariantPrice({ variantId })`        | `VariantPrice \| null` (`null` = sem preço); usa `requestScope`     |
| `setVariantPrice({ variantId, amount })` | `void`; rejeita com `CatalogError`; nunca repete                    |

Ambos usam `settle` (descartam se a versão de contexto mudar; `403` recarrega permissões).

## Estado local do diálogo (`PriceFormDialog`)

`text` (campo), `baseline` (valor inicial: `toPriceInputValue(atual)` ou `''`), `inputError`,
`message` (erro do servidor), `submitting`, `confirmingZero`. Sujo = `text !== baseline`.
