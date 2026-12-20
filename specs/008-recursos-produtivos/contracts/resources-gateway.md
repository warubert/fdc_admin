# Contrato dos gateways de recursos (cliente → API)

Base: [openapi-admin-resources.yaml](../../../docs/openapi-admin-resources.yaml) v1.0.0, prefixo
`/api/v1/admin/resources`. Todas as chamadas usam o cliente autenticado existente (bearer em
memória; `401` → renovação e repetição só de `GET`). Status não listado na linha → `unexpected`.
Corpo fora do formato → `unexpected`. Falha de transporte → `network`. `503` → `unavailable` em
todas as operações. Recurso de outra loja → `404` (`not_found`), sem distinção.

Leitura do código refinado: em `409`, o gateway lê `error.code` do corpo; só preenche `reason` se
o código estiver na coluna "códigos 409" da operação; senão `{ kind: 'conflict' }`.

## Centros de trabalho

| Operação                | Método e caminho                                                  | Envio                                                       | Sucesso                                   | Erros                   | Códigos 409                                                                                 |
| ----------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| `list`                  | `GET /work-centers?limit&offset&status`                           | `status` omitido em Todos                                   | `200` `WorkCenter[]`                      | 401, 403, 422           | —                                                                                           |
| `get`                   | `GET /work-centers/{id}`                                          |                                                             | `200` `WorkCenter`                        | 401, 403, 404           | —                                                                                           |
| `create`                | `POST /work-centers`                                              | `{ name, code, description }` (`description` nulo se vazio) | `201` `WorkCenter`                        | 401, 403, 409, 422      | `duplicate_code`                                                                            |
| `update`                | `PUT /work-centers/{id}`                                          | mesmo corpo (substituição completa)                         | `200` `WorkCenter`                        | 401, 403, 404, 409, 422 | `duplicate_code`                                                                            |
| `setStatus`             | `PUT /work-centers/{id}/status`                                   | `{ status }`                                                | `200` `WorkCenter`                        | 401, 403, 404, 422      | —                                                                                           |
| `listLaborRates`        | `GET /work-centers/{id}/labor-rates?limit=100&offset`             |                                                             | `200` `LaborRate[]`                       | 401, 403, 404, 422      | —                                                                                           |
| `getEffectiveLaborRate` | `GET /work-centers/{id}/labor-rates/effective?date=AAAA-MM-DD`    |                                                             | `200` `{ date, rate: LaborRate \| null }` | 401, 403, 404, 422      | —                                                                                           |
| `addLaborRate`          | `POST /work-centers/{id}/labor-rates` + `Idempotency-Key: <uuid>` | `{ hourly_rate, effective_from }`                           | `201` `LaborRate`                         | 401, 403, 404, 409, 422 | `rate_not_after_latest`, `rate_before_today`, `inactive_resource`, `idempotency_key_reused` |
| `cancelLaborRate`       | `POST /work-centers/{id}/labor-rates/{rate_id}/cancel`            | sem corpo                                                   | `200` `LaborRate`                         | 401, 403, 404, 409      | `rate_already_effective`                                                                    |

## Máquinas

| Operação                  | Método e caminho                                   | Envio                                                                                                        | Sucesso                                     | Erros                   | Códigos 409                                                                                 |
| ------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| `list`                    | `GET /machines?limit&offset&status&work_center_id` | filtros omitidos quando ausentes                                                                             | `200` `Machine[]`                           | 401, 403, 422           | —                                                                                           |
| `get`                     | `GET /machines/{id}`                               |                                                                                                              | `200` `Machine`                             | 401, 403, 404           | —                                                                                           |
| `create`                  | `POST /machines`                                   | `{ name, code, work_center_id }`                                                                             | `201` `Machine`                             | 401, 403, 404, 409, 422 | `duplicate_code`, `inactive_reference`                                                      |
| `update`                  | `PUT /machines/{id}`                               | mesmo corpo                                                                                                  | `200` `Machine`                             | 401, 403, 404, 409, 422 | `duplicate_code`, `inactive_reference`                                                      |
| `setStatus`               | `PUT /machines/{id}/status`                        | `{ status }`                                                                                                 | `200` `Machine`                             | 401, 403, 404, 422      | —                                                                                           |
| `listMachineRates`        | `GET /machines/{id}/rates?limit=100&offset`        |                                                                                                              | `200` `MachineRate[]`                       | 401, 403, 404, 422      | —                                                                                           |
| `getEffectiveMachineRate` | `GET /machines/{id}/rates/effective?date=`         |                                                                                                              | `200` `{ date, rate: MachineRate \| null }` | 401, 403, 404, 422      | —                                                                                           |
| `addMachineRate`          | `POST /machines/{id}/rates` + `Idempotency-Key`    | `{ depreciation_per_hour, energy_per_hour, maintenance_per_hour, effective_from }` — **nunca** `hourly_rate` | `201` `MachineRate`                         | 401, 403, 404, 409, 422 | `rate_not_after_latest`, `rate_before_today`, `inactive_resource`, `idempotency_key_reused` |
| `cancelMachineRate`       | `POST /machines/{id}/rates/{rate_id}/cancel`       | sem corpo                                                                                                    | `200` `MachineRate`                         | 401, 403, 404, 409      | `rate_already_effective`                                                                    |

## Funções

| Operação    | Método e caminho                         | Envio        | Sucesso               | Erros                   | Códigos 409      |
| ----------- | ---------------------------------------- | ------------ | --------------------- | ----------------------- | ---------------- |
| `list`      | `GET /job-functions?limit&offset&status` |              | `200` `JobFunction[]` | 401, 403, 422           | —                |
| `get`       | `GET /job-functions/{id}`                |              | `200`                 | 401, 403, 404           | —                |
| `create`    | `POST /job-functions`                    | `{ name }`   | `201`                 | 401, 403, 409, 422      | `duplicate_name` |
| `update`    | `PUT /job-functions/{id}`                | `{ name }`   | `200`                 | 401, 403, 404, 409, 422 | `duplicate_name` |
| `setStatus` | `PUT /job-functions/{id}/status`         | `{ status }` | `200`                 | 401, 403, 404, 422      | —                |

## Colaboradores (exigem `resources.employees.read` / `.manage`)

| Operação    | Método e caminho                     | Envio                                                          | Sucesso            | Erros                   | Códigos 409                                         |
| ----------- | ------------------------------------ | -------------------------------------------------------------- | ------------------ | ----------------------- | --------------------------------------------------- |
| `list`      | `GET /employees?limit&offset&status` |                                                                | `200` `Employee[]` | 401, 403, 422           | —                                                   |
| `get`       | `GET /employees/{id}`                |                                                                | `200`              | 401, 403, 404           | —                                                   |
| `create`    | `POST /employees`                    | `{ name, job_function_id, registration_code }` (nulo se vazio) | `201`              | 401, 403, 404, 409, 422 | `duplicate_registration_code`, `inactive_reference` |
| `update`    | `PUT /employees/{id}`                | mesmo corpo                                                    | `200`              | 401, 403, 404, 409, 422 | `duplicate_registration_code`, `inactive_reference` |
| `setStatus` | `PUT /employees/{id}/status`         | `{ status }`                                                   | `200`              | 401, 403, 404, 422      | —                                                   |

## Validação das respostas

- Estados fora de `active`/`inactive` (recursos) ou `active`/`cancelled` (taxas) → `unexpected`.
- Valores de taxa fora de `^[0-9]{1,9}(\.[0-9]{1,6})?$`, `currency ≠ BRL`, `time_unit ≠ hour`,
  `effective_from` fora de `AAAA-MM-DD` → `unexpected`.
- `get` e escritas que devolvem `id` diferente do pedido → `unexpected`; taxa com
  `work_center_id`/`machine_id` diferente do dono → `unexpected`; `effective.date` diferente da
  data pedida → `unexpected`.
- `400` não é documentado e vira `unexpected` (o servidor usa `422` para validação).
