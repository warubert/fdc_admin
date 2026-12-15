# Contrato: porta `CategoryGateway`

Fronteira entre a aplicação (thunks) e a API de catálogo. Definida em
`frontend/src/catalog/application/ports.ts`; implementação HTTP em
`frontend/src/catalog/infrastructure/httpCategoryGateway.ts` sobre `createAuthorizedClient`
com os tipos gerados de [`openapi-admin-catalog.yaml`](../../../docs/openapi-admin-catalog.yaml).

```ts
type Result<T> = { ok: true; value: T } | { ok: false; error: CatalogError }

interface CategoryInput {
  name: string
  slug: string | null
  parentId: string | null
}

interface CategoryGateway {
  list(page: { limit: number; offset: number }, signal?: AbortSignal): Promise<Result<Category[]>>
  create(input: CategoryInput): Promise<Result<{ id: string }>>
  update(id: string, input: CategoryInput): Promise<Result<void>>
  remove(id: string): Promise<Result<void>>
}
```

## Regras

- Nunca lança por resposta HTTP ou falha de rede; exceções viram `Result` com erro.
- Mapa de status por operação conforme [data-model.md](../data-model.md#catalogerror); status
  fora do mapa → `unexpected`; `TypeError` do `fetch` → `network`; `AbortError` → `unexpected`
  (o thunk descarta pelo sinal/versão).
- Corpo `200` de `list` que não seja array de categorias válidas → `unexpected`; corpo `201` de
  `create` sem `id` texto → `unexpected`.
- Tradução do transporte: `parent_category_id ↔ parentId`; `update` sempre envia
  `parent_category_id` (nulo ou não) e `name`; `slug` nulo é enviado como `null`.
- Requisições: `GET/POST /api/v1/admin/catalog/categories` e
  `PUT/DELETE /api/v1/admin/catalog/categories/{category_id}`; `list` envia `limit` e `offset`.
- Autenticação: bearer do `CredentialStore` (somente memória); sem `credentials: 'include'`
  (cookie de refresh só nas rotas de autenticação, ADR-014). `401` passa pela renovação única do
  cliente; só `GET` é repetido.
- Não registra URL, cabeçalhos, corpos nem tokens.

## Testes exigidos (fetch falso)

- Cada status documentado de cada operação → `kind` correspondente; um status não documentado
  (ex.: `500`) → `unexpected`; `TypeError` → `network`.
- Corpo inválido → `unexpected`.
- Requisição montada com método, caminho, `limit`/`offset` e corpo em snake_case corretos;
  `update` com `parent_category_id: null` explícito.
- `401` em `GET` com renovação bem-sucedida → repete e devolve o resultado; `401` em
  `POST`/`PUT`/`DELETE` → não repete, devolve `unauthorized`.
- Cabeçalho `Authorization` com o token atual e ausência de `credentials: 'include'`.
