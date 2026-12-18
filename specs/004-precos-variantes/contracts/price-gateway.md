# Contrato: `PriceGateway` sobre a API de preço

Fonte: `docs/openapi-admin-catalog.yaml` (`/api/v1/admin/catalog/variants/{variant_id}/price`),
tipos gerados em `frontend/src/api/generated/catalog.ts` (não editar). Implementação:
`frontend/src/pricing/infrastructure/httpPriceGateway.ts`, com `createAuthorizedClient` e os
auxiliares de `catalog/infrastructure/catalogHttp.ts`. Nada é registrado em log.

## `get(variantId, signal)`

`GET /api/v1/admin/catalog/variants/{variant_id}/price`

| Resposta                                       | Resultado                          |
| ---------------------------------------------- | ---------------------------------- |
| `200` com `Price` válido (research R5)         | `{ ok: true, value: VariantPrice }` |
| `200` fora do formato (amount número, moeda ≠ BRL, variante diferente, casas > 2) | `unexpected` |
| `401`                                          | `unauthorized` (após a renovação já tentada pelo cliente; consultas podem ser repetidas uma vez) |
| `403`                                          | `forbidden`                        |
| `404`                                          | `not_found` (thunk → sem preço)    |
| `503`                                          | `unavailable`                      |
| outro status                                   | `unexpected`                       |
| `TypeError` do fetch                           | `network`                          |

## `set(variantId, amount)`

`PUT /api/v1/admin/catalog/variants/{variant_id}/price` com corpo `{ "amount": amount }`, onde
`amount` já é o texto normalizado (`^[0-9]+(\.[0-9]{1,2})?$`). Nunca repetido após `401`.

| Resposta        | Resultado        |
| --------------- | ---------------- |
| `204`           | `{ ok: true }`   |
| `401`           | `unauthorized`   |
| `403`           | `forbidden`      |
| `404`           | `not_found`      |
| `422`           | `validation`     |
| `503`           | `unavailable`    |
| outro (`429`…)  | `unexpected`     |
| `TypeError`     | `network`        |

Testes do gateway (`httpPriceGateway.test.ts`) usam `fetch` falso e conferem: URL e método, corpo
exato (`{"amount":"1234.5"}`), cada linha das tabelas acima e que o valor da resposta continua
texto.
