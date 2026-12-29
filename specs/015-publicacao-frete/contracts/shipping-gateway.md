# Contrato: ShippingGateway (`shipping/application/ports.ts`)

Porta sobre `openapi-admin-shipping.yaml` v1.0.0. Nunca lança exceções para respostas HTTP ou
falhas de rede; devolve `Result<T, ShippingError>`. Sem `Idempotency-Key` (o contrato não usa): o
`PUT` substitui tudo; ainda assim, nunca é repetido automaticamente.

```ts
interface ShippingGateway {
  getSettings(signal?: AbortSignal): Promise<Result<ShippingSettings, ShippingError>>
  replaceSettings(input: ShippingSettingsInput): Promise<Result<ShippingSettings, ShippingError>>
}
interface ShippingDeps { shippingGateway: ShippingGateway; requestScope: RequestScope }
```

`ShippingSettingsInput` é o tipo do domínio que espelha o corpo do contrato (snake_case montado
no gateway ou no domínio — o gateway envia exatamente o formato de
`components['schemas']['ShippingSettingsInput']`).

| Operação | Rota | Sucesso | Erros mapeados |
| --- | --- | --- | --- |
| getSettings | `GET /api/v1/admin/shipping/settings` | `200 ShippingSettings` | 401 unauthorized, 403 forbidden, 503 unavailable |
| replaceSettings | `PUT /api/v1/admin/shipping/settings` | `200 ShippingSettings` | 401, 403, 413 validation (`payload_too_large`), 422 validation (`shipping_regions_overlap` quando o código vier; `validation_error` fica sem `reason`), 503 |

- Qualquer outro status → `unexpected`; falha de transporte → `network`.
- Resposta validada de forma estrita: `version`/`preparation_days`/prazos inteiros, CEPs com 8
  dígitos, `fee.amount` e `free_shipping_min_subtotal.amount` no formato decimal (`isAmount`),
  `currency === 'BRL'`, `updated_at`/`updated_by_user_id` string ou `null`. Fora disso →
  `unexpected`.

## Thunks (`shipping/application/shippingThunks.ts`)

| Thunk | Arg | Fulfilled |
| --- | --- | --- |
| `shipping/load` | `void` | `ShippingSettings` |
| `shipping/save` | `ShippingSettingsInput` | `ShippingSettings` |

Ambos com `settle` e `meta.discarded`.
