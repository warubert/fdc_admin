# Contrato: `MaterialStockGateway`

Porta em `frontend/src/materialStock/application/ports.ts`; implementação HTTP em
`infrastructure/httpMaterialStockGateway.ts` com os clientes tipados existentes
(`api/generated/materials.ts` e `api/generated/inventory.ts`) e os utilitários de
`catalog/infrastructure/catalogHttp`. Nunca lança: devolve `Result<T>` com `CatalogError`.

```ts
interface MaterialStockGateway {
  getBalance(materialId: string, signal?: AbortSignal): Promise<Result<MaterialBalance>>
  listMovements(materialId: string, page: PageRequest, signal?: AbortSignal):
    Promise<Result<MaterialMovement[]>>
  record(materialId: string, request: MaterialMovementRequest, idempotencyKey: string):
    Promise<Result<MaterialMovement>>
  getAvailability(materialId: string, signal?: AbortSignal): Promise<Result<MaterialAvailability>>
}

interface MaterialStockDeps {
  materialStockGateway: MaterialStockGateway
  requestScope: RequestScope
  newIdempotencyKey: () => string
}
```

| Método | Requisição | Sucesso | Erros mapeados |
| ------ | ---------- | ------- | -------------- |
| `getBalance` | `GET /api/v1/admin/inventory/materials/{material_id}/stock` | `200` → `MaterialBalance` | 401, 403, 404 |
| `listMovements` | `GET .../materials/{material_id}/movements?limit&offset` | `200` → lista (mais recente primeiro) | 401, 403, 404, 422 |
| `record` | `POST .../materials/{material_id}/movements`, cabeçalho `Idempotency-Key: <uuid>`, corpo do data-model | `201` ou `200` (repetição idempotente) → `MaterialMovement` | 401, 403, 404, 409 → `conflict`, 422 → `validation` |
| `getAvailability` | `GET .../materials/{material_id}/availability` | `200` → `MaterialAvailability` | 401, 403, 404, 422, 503 → `unavailable` |

Regras:

- Qualquer status não listado (inclusive `429`, `500`, `502`) → `{ kind: 'unexpected' }`; falha de
  rede → `network`; aborto pelo `signal` → tratado pelo `settle` (descartado).
- Resposta `2xx` fora do formato (campo ausente, padrão decimal inválido, unidade fora do
  catálogo, `material_id` diferente, lista que não é array, algum item inválido) →
  `unexpected`, sem valores parciais.
- `record` envia exatamente `{ movement_type, quantity, unit_code, reason }` mais `note` e
  `unit_cost` só quando não nulos. Nunca repete a chamada.
- `limit` 25 e `offset` calculado pela página (≤ 10.000).
