# Research: Página de equipe

## R1 — Onde fica o código

- **Decision**: módulo novo `frontend/src/team/` (domain/application/infrastructure/state/ui).
- **Rationale**: um módulo por área, como `materials/` e `materialStock/`; não muda a porta nem o
  slice de identidade (decisão D2).
- **Alternatives considered**: ampliar `IdentityGateway`/`identitySlice` (misturaria sessão e
  gestão de equipe, e o slice de identidade não zera na troca de loja).

## R2 — Erros e thunks

- **Decision**: reutilizar `CatalogError` (`unauthorized | forbidden | not_found | conflict |
  validation | unavailable | network | unexpected`), `Result`, `catalogThunkCreator<TeamDeps>()`,
  `settle` e `DISCARDED`, e os auxiliares `attempt`, `errorFrom`, `noContent`, `failure`,
  `COMMON_ERRORS` de `catalog/infrastructure/catalogHttp.ts`.
- **Rationale**: `materials/` já faz isso; `settle` dá o descarte por `tenantContextVersion` e a
  recarga de permissões em `403` (`handleForbidden`), exigidos pelos Princípios I e III.
- **Alternatives considered**: tipo de erro próprio da equipe (duplicaria o `settle`, que é
  genérico só sobre `CatalogErrorKind`).

## R3 — Status por operação (contrato v2.0.0)

| Operação | Sucesso | Recusas documentadas → kind |
| --- | --- | --- |
| `GET /api/v1/identity/team` | `200` array de `TeamMember` | `401 unauthorized`, `403 forbidden` (+ `500` → `unexpected`) |
| `PUT /api/v1/identity/team/{user_id}/role` | `204` | `401`, `403 forbidden`, `404 not_found`, `422 validation` |
| `POST /api/v1/identity/invitations` | `202` `{ id, expires_at }` | `401`, `403 forbidden`, `409 conflict`, `422 validation`, `503 unavailable` |
| `DELETE /api/v1/identity/team/{user_id}` | `204` | `401`, `403 forbidden` |

Qualquer outro status (inclusive `429`, não documentado nessas rotas — decisão D1) → `unexpected`.
Falha de transporte → `network`. `COMMON_ERRORS` inclui `503` → `unavailable`; mantê-lo também
para as demais rotas é inofensivo e coerente com os outros gateways.

Os `401` são tratados pelo cliente autorizado (renovação via refresh e, se recusada, fim da
sessão). Consultas podem ser repetidas após renovar; mutações não (mesma regra dos gateways
existentes: ver `createAuthorizedClient`).

## R4 — Regras do backend observadas (fdc_backend)

- Só o proprietário (`is_owner` e papel `owner`) convida, troca papel e remove; `owner` nunca é
  atribuível; o papel do proprietário não muda e ele não pode ser removido.
- Convite para e-mail que já é membro ativo → `409`. Convites pendentes não são listáveis.
- Remover membro desconhecido ou já removido → `403`; a remoção desativa a membership.
- Lista ordenada pelo servidor: proprietário primeiro, depois e-mail.
- Permissões por papel (`fdc_backend/src/identity.rs`): 16 chaves —
  `team.read`, `team.manage`, `catalog.products.read`, `catalog.products.write`,
  `materials.read`, `materials.manage`, `inventory.stock.read`, `inventory.stock.adjust`,
  `procurement.orders.read`, `procurement.orders.manage`, `customers.read`, `customers.manage`,
  `promotions.read`, `promotions.manage`, `notifications.read`, `audit.read`.

## R5 — Rótulos das permissões

- **Decision**: mapa puro em `team/domain/permissionLabels.ts`:

| Chave | Rótulo |
| --- | --- |
| team.read | Ver a equipe |
| team.manage | Gerir a equipe |
| catalog.products.read | Ver o catálogo |
| catalog.products.write | Editar o catálogo |
| materials.read | Ver materiais |
| materials.manage | Gerir materiais |
| inventory.stock.read | Ver o estoque |
| inventory.stock.adjust | Movimentar o estoque |
| procurement.orders.read | Ver compras |
| procurement.orders.manage | Gerir compras |
| customers.read | Ver clientes |
| customers.manage | Gerir clientes |
| promotions.read | Ver promoções |
| promotions.manage | Gerir promoções |
| notifications.read | Ver notificações |
| audit.read | Ver a auditoria |

  Chave desconhecida → a própria chave (FR-002a). A ordem exibida é a do servidor.
- **Rationale**: o clarify pediu nomes em português; o fallback evita esconder permissão nova.

## R6 — Papéis atribuíveis

- **Decision**: `ASSIGNABLE_ROLES` na ordem do enum `AssignableRole` do contrato (administrator,
  catalog_manager, materials_manager, inventory_manager, procurement_manager, customer_manager,
  auditor), com rótulos de `roleLabel`.
- **Rationale**: o tipo `Role` e os rótulos já existem em `identity/domain`; o `AssignableRole`
  gerado garante a compatibilidade com o contrato.

## R7 — Validação do convite

- **Decision**: e-mail com espaços aparados, obrigatório, formato `algo@algo.dominio` sem espaços
  (regex simples) e até 254 caracteres; papel obrigatório (sem pré-seleção). O servidor continua a
  autoridade (`422`).
- **Rationale**: orienta o usuário sem duplicar regras do backend (Princípio I).

## R8 — Expiração do convite

- **Decision**: `expires_at` (Unix em segundos) formatado em pt-BR com data e hora no fuso do
  navegador (`Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })`), por
  função pura com fuso injetável para teste.
- **Rationale**: "Datas: a API usa UTC; a conversão ocorre apenas na apresentação" (constituição).

## R9 — UX da lista e das ações

- **Decision**: lista semântica (`<ul>`/`<li>`) responsiva em vez de tabela larga: cada item mostra
  e-mail (quebrando com `break-all`/`min-w-0`), selo "Proprietário", "(você)", papel, botão
  "Ver permissões de {e-mail}" com `aria-expanded` e `aria-controls`, e — para quem tem
  `team.manage` e o membro não é proprietário — "Alterar papel de {e-mail}" e
  "Remover {e-mail}". Região `role="status"` única para carregamento e sucessos (padrão de
  `CategoriesScreen`). Expansão é estado local do componente.
- **Rationale**: FR-014 (tela pequena), acessibilidade e o padrão de nomes acessíveis já usado nas
  tabelas de categoria (`Editar {nome}`).
- **Alternatives considered**: tabela com rolagem horizontal (proibida pela UX mínima).

## R10 — Atualização após mutações

- **Decision**: após sucesso de troca/remoção (ou recusa da remoção), fechar o diálogo, mostrar o
  aviso e recarregar a lista (`loadTeam`); o convite não recarrega a lista (o convidado só aparece
  após aceitar).
- **Rationale**: o servidor é a fonte de verdade; não há atualização otimista (FR-011).

## R11 — Navegação

- **Decision**: acrescentar `{ id: 'team', label: 'Equipe', href: '/equipe', requiredPermission:
  'team.read' }` ao fim de `ADMIN_AREAS`.
- **Rationale**: FR-001; `navigationAreas` já filtra por permissão e `isAreaActive` cobre a rota.

## R12 — Validação manual

- **Decision**: roteiro em `quickstart.md` com o backend local, contas de validação existentes
  (fora do repositório) e MailCatcher; resultados registrados no plano do Admin.
- **Rationale**: clarify (aceite inclui backend local) e Princípio VI.
