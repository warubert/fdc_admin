# Contrato interno: portas de materiais

Portas em `frontend/src/materials/application/ports.ts`; implementações HTTP em
`frontend/src/materials/infrastructure/` sobre `createAuthorizedClient<MaterialsPaths>` (tipos de
`src/api/generated/materials.ts`). Nenhum método lança exceção para resposta HTTP ou rede:
devolvem `Result<T>` (`{ ok: true, value } | { ok: false, error: CatalogError }`). Consultas recebem
`AbortSignal`; mutações não são repetidas (o cliente autenticado só repete `GET` após renovar a
sessão). Nada é registrado em log.

## MaterialCategoryGateway

| Método | Rota | Sucesso | Erros mapeados (demais → `unexpected`) |
| ------ | ---- | ------- | -------------------------------------- |
| `list({ limit, offset }, signal)` | `GET /api/v1/admin/materials/categories` | `200` `MaterialCategory[]` | 401, 403, 422 `validation`, 503 |
| `create({ name })` | `POST .../categories` | `201` `MaterialCategory` | 401, 403, 409 `conflict`, 422 `validation`, 503 |
| `rename(id, { name })` | `PUT .../categories/{category_id}` | `200` `MaterialCategory` | 401, 403, 404 `not_found`, 409, 422, 503 |
| `remove(id)` | `DELETE .../categories/{category_id}` | `204` | 401, 403, 404, 409 `conflict`, 503 |

## MaterialGateway

| Método | Rota | Sucesso | Erros mapeados |
| ------ | ---- | ------- | -------------- |
| `listUnits(signal)` | `GET /api/v1/admin/materials/units` | `200` `Unit[]` | 401, 403, 503 |
| `list({ limit, offset, status }, signal)` | `GET /api/v1/admin/materials` (`status` omitido quando `null`) | `200` `Material[]` | 401, 403, 422, 503 |
| `get(id, signal)` | `GET /api/v1/admin/materials/{material_id}` | `200` `MaterialDetails` | 401, 403, 404, 503 |
| `create({ name, categoryId, baseUnit })` | `POST /api/v1/admin/materials` (`category_id`, `base_unit`) | `201` `MaterialDetails` | 401, 403, 404 `not_found` (categoria), 422, 503 |
| `update(id, { name, categoryId })` | `PUT .../{material_id}` (só `name`, `category_id`) | `200` `MaterialDetails` | 401, 403, 404, 422, 503 |
| `setStatus(id, status)` | `PUT .../{material_id}/status` | `200` `MaterialDetails` | 401, 403, 404, 503 |
| `addConversion(id, unitCode)` | `POST .../{material_id}/conversions` (`{ unit_code }`) | `201` `Conversion` | 401, 403, 404, 409, 422, 503 |
| `removeConversion(id, unitCode)` | `DELETE .../{material_id}/conversions/{unit_code}` | `204` | 401, 403, 404, 409, 503 |

`503` não é documentado pelo contrato de materiais, mas é tratado como `unavailable` em todas as
rotas por `COMMON_ERRORS` (mesma regra das etapas anteriores; Princípio V lista `503` como
resposta a exibir).

## Validação das respostas (`materialDto.ts`)

- `Category`: `id` e `name` texto.
- `Unit`: `code` em `UnitCode`, `dimension` em `Dimension`.
- `Material`: `id`, `name`, `category_id`, `category_name` texto; `base_unit` em `UnitCode`;
  `status` em `active|inactive`.
- `Conversion`: `unit_code` e `base_unit` em `UnitCode`; `factor_to_base` casa com
  `^[0-9]+(\.[0-9]+)?$`.
- `MaterialDetails`: `material` válido, `conversions` lista válida e cada `base_unit` igual ao do
  material; em `get`, `material.id` igual ao pedido.
- Qualquer violação → `{ ok: false, error: { kind: 'unexpected' } }` (FR-021).

## Fakes para testes

`frontend/src/materials/application/testing/` com `createFakeMaterialCategoryGateway` e
`createFakeMaterialGateway` (respostas programáveis, gravação das chamadas), no padrão de
`inventory/application/testing/`.
