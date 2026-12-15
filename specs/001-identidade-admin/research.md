# Research: Identidade administrativa (Etapa 3)

Fase 0 do [plano](plan.md). Cada item registra decisão, racional e alternativas. Fontes:
[spec](spec.md), [constituição](../../.specify/memory/constitution.md) v1.2.0,
[AGENTS.md](../../frontend/AGENTS.md), [ADR-002](../../docs/decisions/ADR-002-identidade-administrativa-autenticacao.md),
[ADR-012](../../docs/decisions/ADR-012-limitacao-autenticacao.md),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md), contrato
[identity](../../docs/openapi-admin-identity.yaml), guias instalados do Next 16.5
(`node_modules/next/dist/docs/`) e do Redux Toolkit (`node_modules/@reduxjs/toolkit/skills/`).

## R1. Onde fica o token bearer

- **Decisão**: o token fica fora do Redux, em um `CredentialStore` criado junto com cada store
  por `makeStore` e entregue aos thunks como `extraArgument`. O estado Redux guarda apenas
  `expiresAt` e o status da sessão.
- **Racional**: atende "somente em memória" (Princípio IV, ADR-002) sem expor o token em
  DevTools de desenvolvimento, em snapshots de estado de testes ou em qualquer log acidental de
  ações (AGENTS.md: "não registre o estado ou ações em logs"). Continua sendo uma instância
  por store, sem singleton de módulo (ADR-013).
- **Alternativas**: token no slice `session` (simples, mas visível em DevTools e em
  serializações do estado); variável de módulo (proibida: compartilhada entre requisições no
  servidor).

## R2. Organização por domínio e camadas

- **Decisão**: módulo `src/identity/` com cinco pastas: `domain/` (tipos e funções puras),
  `application/` (thunks e porta `IdentityGateway`), `infrastructure/` (gateway sobre
  `openapi-fetch`), `state/` (slices e selectors) e `ui/` (Client Components). Eventos que
  outros domínios precisam ouvir (`sessionEnded`, `tenantContextReset`) ficam em
  `src/identity/state/events.ts`.
- **Racional**: Princípio VIII (DDD + Clean Architecture): `domain/` não importa React, Next,
  Redux nem HTTP; `ui/` não chama a API; o gateway é a abstração da fronteira (SOLID-D) e é
  substituído por um fake nos testes.
- **Alternativas**: pastas por tipo técnico (`components/`, `services/`), rejeitadas por
  dispersar o domínio; uma camada de casos de uso separada dos thunks, rejeitada por ser
  especulativa nesta etapa (Princípio VII): os thunks são os casos de uso.

## R3. Efeitos assíncronos

- **Decisão**: `createAsyncThunk` para `login`, `loadIdentity`, `selectTenant` e `logout`, com
  `extraArgument = { gateway, credentials, requestScope, clock }`. Sem listener middleware nesta
  etapa e sem RTK Query.
- **Racional**: são fluxos imperativos disparados por um ponto (guia `handle-side-effects`);
  RTK Query não foi adotado (ADR-013). A injeção pelo `extraArgument` deixa os thunks testáveis
  com fakes.
- **Alternativas**: chamadas à API dentro dos componentes (viola Clean Architecture); listener
  middleware para reagir a `sessionEnded` (desnecessário: os slices reagem por
  `extraReducers`).

## R4. Descarte de respostas da loja anterior

- **Decisão**: o slice `identity` mantém `tenantContextVersion` (inteiro). A ação
  `tenantContextReset` incrementa a versão e é despachada ao iniciar a troca, ao perder a loja
  ativa e ao encerrar a sessão. Thunks que dependem da loja capturam a versão no início e
  usam `condition`/verificação final para descartar o resultado se a versão mudou. Além disso,
  o `RequestScope` (por store) aborta, com `AbortController`, as requisições abertas do
  contexto anterior.
- **Racional**: o aborto cobre o caso comum; a versão cobre a corrida entre aborto e resposta
  já recebida (FR-017, cenário 4 da História 3). Os slices por loja das próximas etapas só
  precisam ouvir `tenantContextReset` e `sessionEnded`.
- **Alternativas**: só `AbortController` (não protege respostas já resolvidas); recriar o store
  a cada troca (perde a sessão e quebra o `StoreProvider`).

## R5. Proteção das rotas e endereço de retorno

- **Decisão**: rotas `/login` (pública) e o grupo `(painel)` com um layout cliente que contém
  o `SessionGate`. Sem sessão, o gate faz `router.replace('/login?returnTo=<caminho atual>')`
  em efeito; no servidor e antes da hidratação renderiza o estado de carregamento. Após login
  bem-sucedido, a página de login navega para `sanitizeReturnTo(returnTo)`; lá o gate conduz a
  seleção de loja no próprio endereço, o que satisfaz FR-027 sem estado extra. `useSearchParams`
  fica em um Client Component envolto em `<Suspense>` (doc `use-search-params.md`).
- **Racional**: o servidor nunca conhece a sessão (token só em memória), então decisões de
  autenticação ficam no cliente; `redirect()` em Client Component durante SSR faria redirecionamento
  no servidor (doc `redirect.md`), por isso se usa `useRouter().replace` em efeito. `proxy`
  (antigo middleware) não se aplica pelo mesmo motivo. O endereço permanece dono do router
  (guia `design-state-ownership`): `returnTo` não é copiado para o Redux.
- **Alternativas**: `proxy.ts` com cookie (exigiria persistir credencial, proibido); guardar o
  destino no Redux (duplica estado do router).

## R6. Validação do `returnTo`

- **Decisão**: função pura `sanitizeReturnTo(raw)` aceita somente caminhos que começam com uma
  única `/`, sem `//`, `\`, esquema, caracteres de controle ou destino `/login`; qualquer outro
  valor vira `/`. Comprimento máximo de 2048 caracteres.
- **Racional**: evita redirecionamento aberto (FR-027) e é testável isoladamente.
- **Alternativas**: `new URL(raw, origin)` comparando origem (válido, mas menos explícito sobre
  `\` e caracteres de controle; pode ser usado internamente na implementação).

## R7. Expiração da sessão

- **Decisão**: `SessionExpiryWatcher` agenda o encerramento em `expiresAt` com temporizadores
  encadeados de no máximo 24 horas cada; ao disparar (ou ao voltar o foco da aba com o prazo
  vencido), despacha `sessionEnded({ reason: 'expired' })`. A regra "expirou?" é a função pura
  `isSessionExpired(expiresAt, now)`.
- **Racional**: a sessão dura 30 dias (ADR-002) e `setTimeout` estoura acima de 2³¹−1 ms
  (~24,8 dias), disparando imediatamente; o encadeamento evita isso. Abas suspensas podem
  atrasar temporizadores, por isso a verificação ao focar (FR-009).
- **Alternativas**: verificar só nas requisições (não atende "mesmo sem nova requisição");
  um único `setTimeout` (estouro).

## R8. Mapeamento de erros da API

- **Decisão**: o gateway converte respostas em um `IdentityError` do domínio:
  `invalid_credentials` (401 no login), `unauthorized` (401 nas demais), `forbidden` (403),
  `not_found` (404), `validation` (422), `rate_limited` com `retryAfterSeconds` (429),
  `unavailable` (503), `network` (falha de transporte) e `unexpected` (500 ou formato
  inesperado). A mensagem do servidor não é exibida literalmente; a UI usa textos próprios em
  pt-BR. `parseRetryAfter` usa 60 s quando o cabeçalho falta ou é inválido.
- **Racional**: FR-003/004/005/023; sem vazar detalhes técnicos; o contrato não documenta `503`
  em `GET /identity` e `PUT /identity/tenant`, mas o mapeamento é genérico e cobre o caso.
- **Alternativas**: propagar a resposta crua do `openapi-fetch` (acopla UI a HTTP).

## R9. 401 em qualquer requisição autenticada

- **Decisão**: o cliente autenticado usa um middleware do `openapi-fetch` que injeta
  `Authorization` a partir do `CredentialStore` e, ao receber `401`, chama
  `onUnauthorized`, que despacha `sessionEnded({ reason: 'revoked' })`. A exceção é o
  `POST /api/v1/auth/logout`: seu 401 significa sessão já encerrada e é tratado pelo thunk
  `logout` como `logout`, evitando motivos concorrentes. O middleware nunca
  registra cabeçalhos.
- **Racional**: um ponto único para FR-008 que as próximas etapas reutilizam (catálogo,
  estoque).
- **Alternativas**: tratar 401 em cada thunk (repetitivo e sujeito a esquecimento).

## R10. Confirmação de alterações não salvas

- **Decisão**: `UnsavedChangesProvider` (contexto React) com registro de formulários sujos via
  hook `useUnsavedChanges(isDirty)` e a função `confirmDiscard()` usada pelo seletor de loja e
  pelo botão sair. Não fica no Redux. O diálogo de confirmação é acessível (foco preso,
  `Esc` cancela).
- **Racional**: é estado de interação da interface, não de domínio; o conteúdo dos formulários
  continua local (spec, Key Entities; guia `design-state-ownership`); o mecanismo fica pronto
  para as próximas etapas (FR-026).
- **Alternativas**: flag no Redux (mistura UI efêmera no estado de domínio); `window.confirm`
  (não testável de forma confiável e fora do padrão visual).

## R11. Ferramentas de teste

- **Decisão**: adicionar como dependências de desenvolvimento `@testing-library/react`,
  `@testing-library/user-event` e `jsdom`, usando o ambiente `jsdom` apenas nos arquivos de
  teste de componentes interativos (`// @vitest-environment jsdom`). Domínio, slices,
  selectors e thunks continuam em ambiente `node`. Versões compatíveis com React 19.3 e
  Vitest 5.1 serão fixadas no lockfile na implementação.
- **Racional**: os cenários de aceite são interativos (enviar formulário, contagem regressiva,
  confirmar diálogo, trocar loja); `renderToStaticMarkup`, usado hoje, não executa efeitos nem
  eventos. Princípio VII: dependência justificada por necessidade concreta.
- **Alternativas**: testar só lógica pura e validar a UI manualmente (deixa sem teste
  automatizado cenários exigidos pelo Princípio VI); Playwright E2E (mais pesado; a integração
  real é coberta pela validação manual do [quickstart](quickstart.md)).

## R12. Seleção automática com loja única

- **Decisão**: função pura `resolveTenantEntry(identity)` retorna `active` (loja ativa válida),
  `auto` (uma loja, sem ativa), `choose` (duas ou mais) ou `none` (nenhuma). `auto` faz o thunk
  `enterAfterLogin` disparar `selectTenant` uma vez, só depois de a identidade estar gravada no
  store (a seleção avança a versão de contexto e valida a loja contra as memberships do store); em falha, exibe o seletor com erro e não tenta de novo sozinho.
- **Racional**: Clarifications Q1; sem presumir que o login selecionou a loja (Princípio III);
  sem repetição automática.
- **Alternativas**: tratar `active_tenant_id` não pertencente às memberships como válido
  (rejeitado: edge case da spec).
