# Contrato do gateway de engenharia (cliente → API)

Base: [openapi-admin-engineering.yaml](../../../docs/openapi-admin-engineering.yaml) v1.0.0,
prefixo `/api/v1/admin/engineering`. Todas as chamadas usam o cliente autenticado existente
(bearer em memória; `401` → renovação e repetição só de `GET`). Status não listado na linha →
`unexpected`. Corpo fora do formato → `unexpected`. Falha de transporte → `network`. `503` →
`unavailable` em todas as operações (`COMMON_ERRORS`, como nos gateways de recursos). `429` não
é documentado no contrato de engenharia e vira `unexpected`, como nos gateways de estoque, preço
e recursos. Recurso de outra
loja → `404` (`not_found`), sem distinção.

Leitura do código refinado: em `409` e `422`, o gateway lê `error.code` do corpo e só o usa como
`kind` se estiver na coluna da operação; senão `{ kind: 'conflict' }` (409) ou
`{ kind: 'validation' }` (422). `error.message` (em inglês) nunca é guardado; o painel usa textos
próprios em português.

## Porta `SpecificationGateway`

| Operação         | Método e caminho                                                                 | Envio                                                                                                                       | Sucesso                                           | Erros                   | Códigos 409                                                                                                                                                      | Códigos 422                                                                          |
| ---------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `listVersions`   | `GET /variants/{variant_id}/specification-versions?limit&offset`                 | `limit` 25 (página) ou 100 (diálogo de cópia)                                                                               | `200` `SpecificationVersionSummary[]`             | 401, 403, 404, 422      | —                                                                                                                                                                | —                                                                                    |
| `getCurrent`     | `GET /variants/{variant_id}/specification-versions/current`                      |                                                                                                                             | `200` `{ version: SpecificationVersion \| null }` | 401, 403, 404           | —                                                                                                                                                                | —                                                                                    |
| `getVersion`     | `GET /specification-versions/{version_id}`                                       |                                                                                                                             | `200` `SpecificationVersion`                      | 401, 403, 404           | —                                                                                                                                                                | —                                                                                    |
| `createVersion`  | `POST /variants/{variant_id}/specification-versions` + `Idempotency-Key: <uuid>` | `{ source_version_id, notes }` (`null` quando ausentes)                                                                     | `201` `SpecificationVersion`                      | 401, 403, 404, 409, 422 | `idempotency_key_reused`, `draft_already_exists`, `archived_variant`                                                                                             | —                                                                                    |
| `replaceContent` | `PUT /specification-versions/{version_id}`                                       | `{ revision, notes, items: ItemInput[], operations: OperationInput[] }` — conteúdo inteiro; `machine_id` `null` sem máquina | `200` `SpecificationVersion`                      | 401, 403, 404, 409, 422 | `invalid_transition`, `stale_revision`, `inactive_reference`, `unit_not_allowed`, `machine_work_center_mismatch`                                                 | `duplicate_material`, `duplicate_sequence`, `quantity_precision`, `too_many_entries` |
| `deleteDraft`    | `DELETE /specification-versions/{version_id}`                                    | sem corpo                                                                                                                   | `204`                                             | 401, 403, 404, 409      | `invalid_transition`                                                                                                                                             | —                                                                                    |
| `approve`        | `POST /specification-versions/{version_id}/approve`                              | `{ revision }`                                                                                                              | `200` `SpecificationVersion`                      | 401, 403, 404, 409, 422 | `invalid_transition`, `stale_revision`, `incomplete_specification`, `archived_variant`, `inactive_reference`, `unit_not_allowed`, `machine_work_center_mismatch` | —                                                                                    |
| `obsolete`       | `POST /specification-versions/{version_id}/obsolete`                             | sem corpo                                                                                                                   | `200` `SpecificationVersion`                      | 401, 403, 404, 409      | `invalid_transition`                                                                                                                                             | —                                                                                    |

Consultas recebem `signal`; escritas nunca recebem sinal e nunca são repetidas pelo gateway.

`ItemInput` = `{ material_id, kind, quantity, unit, planned_loss_percent }` (decimais como texto
com ponto). `OperationInput` = `{ sequence, name, work_center_id, machine_id, setup_minutes,
run_minutes_per_unit }`.

## Gateways reutilizados (sem alteração de contrato)

| Uso                                 | Porta existente                             | Chamada                                                                     |
| ----------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------- |
| Índice de materiais                 | `MaterialGateway.list` (`materials`)        | `limit=100`, `offset` crescente, `status: null`, até página incompleta/teto |
| Conversões do material escolhido    | `MaterialGateway.get` (`materials`)         | `GET /materials/{id}` → `conversions`                                       |
| Índice de centros de trabalho       | `WorkCenterGateway.list` (`resources`)      | idem, `status: null`                                                        |
| Índice de máquinas                  | `MachineGateway.list` (`resources`)         | idem, `status: null`, `workCenterId: null`                                  |
| Produtos (cópia)                    | `ProductGateway.list` (`catalog`)           | idem, sem filtro de estado                                                  |
| Variantes do produto (cópia)        | `VariantGateway.list` (`catalog`)           | `limit=100`, `offset` crescente                                             |
| Identificação da variante da página | `loadProduct` + `locateVariant` (`catalog`) | como em `VariantStockScreen`                                                |

## Validação das respostas (`specificationDto.ts`)

- `status` ∈ {draft, approved, obsolete}; `origin` ∈ {empty, revision, copy}; `kind` ∈
  {direct_material, packaging}; `unit`/`base_unit` ∈ códigos de unidade; `version_number`,
  `revision`, `position` inteiros ≥ 1; `sequence` inteiro de 1 a 9.999.
- Decimais (`quantity`, `base_quantity`, `planned_loss_percent`, `gross_base_quantity`,
  `setup_minutes`, `run_minutes_per_unit`) por `isDecimalText(…, 'free')` sem sinal.
- Instantes ISO; `approved_at`/`obsoleted_at`/`source_version_id`/`notes`/`machine_id` aceitam
  `null`; `created_by` etc. são UUID e descartados.
- `variant_id` da resposta MUST igualar o `variant_id` pedido (lista, vigente, criação); senão
  `unexpected`.
- Qualquer violação → `unexpected` para a resposta inteira (nunca exibição parcial).
