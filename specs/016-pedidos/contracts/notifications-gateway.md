# Contrato: NotificationsGateway (porta `notifications/application/ports.ts`)

Implementação: `notifications/infrastructure/httpNotificationsGateway.ts`, sobre
`createAuthorizedClient<NotificationsPaths>` (tipos de `src/api/generated/notifications.ts`,
gerados a partir desta etapa). Nunca lança; nada em log.

| Método | Rota | Sucesso | Erros |
| --- | --- | --- | --- |
| `listNotifications({ unread?, limit }, signal)` | `GET /api/v1/admin/notifications` | `200` → `Notification[]` (array direto) | 401, 403, 422, 429, 503 |
| `markRead(notificationId)` | `PUT /api/v1/admin/notifications/{notification_id}/read` | `200` → `Notification` | 400, 401, 403, 404, 429, 503 |

- Itens com `event_type` ou `resource_type` fora do enum do contrato tornam a resposta
  `unexpected` (validação estrita); itens válidos de outros tipos são devolvidos e filtrados no
  domínio (`toOrderNotices`).
- `400`/`404` de `markRead` → `not_found` (o aviso não está mais acessível); o contador é relido.
- `markRead` é idempotente no servidor, mas não é repetido automaticamente.

Fake: `notifications/application/testing/fakeNotificationsGateway.ts`.
