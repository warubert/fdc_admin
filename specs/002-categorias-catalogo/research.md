# Research: Categorias do catálogo

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Date**: 2026-12-15

Fontes: [contrato de catálogo](../../docs/openapi-admin-catalog.yaml), ADR-003, ADR-004, ADR-013,
ADR-014, código do backend irmão (`../fdc_backend/src/catalog*`, `src/presentation/catalog.rs`,
`src/presentation/api_error.rs`) e o código existente do frontend (`src/identity`, `src/api`,
`src/store`). Não houve itens "NEEDS CLARIFICATION" no Technical Context; as decisões abaixo
resolvem lacunas de desenho e respostas ambíguas da API.

## R1. Organização do módulo

- **Decision**: novo domínio `frontend/src/catalog/` com as mesmas camadas de `src/identity/`
  (`domain`, `application`, `infrastructure`, `state`, `ui`); os arquivos desta etapa usam o
  prefixo `category`/`categories`, pois produtos e variantes (Etapa 5) também pertencem ao
  catálogo.
- **Rationale**: Princípio VIII (DDD/Clean Architecture) e o padrão já validado na Etapa 3; a
  Etapa 5 acrescenta arquivos ao mesmo domínio sem reorganização.
- **Alternatives considered**: `src/categories/` isolado (separa conceitos do mesmo contexto
  delimitado); pasta única por feature sem camadas (mistura domínio e React).

## R2. Dono de cada estado

- **Decision**:
  - Redux, slice `categories`: página atual (itens, número, situação, erro) e índice completo
    de categorias da loja (itens, `truncated`, situação, erro). São dados por loja,
    compartilhados entre a lista, os diálogos e a Etapa 5 (associação a produtos).
  - URL: número da página (`?pagina=N`), dono único da navegação (FR-003a).
  - Estado local do componente: rascunho do formulário, erros de campo, filtro do campo de pai,
    diálogo aberto e mensagens de envio.
- **Rationale**: ADR-013 e o guia `design-state-ownership` do RTK instalado (formulário local até
  confirmar; rota como fonte da navegação); evita duplicar a página no store e na URL.
- **Alternatives considered**: página no Redux (duas fontes de verdade); RTK Query (não adotado,
  ADR-013); tudo em estado local (perderia o índice entre telas e o descarte central por loja).

## R3. Isolamento de loja e respostas atrasadas

- **Decision**: o slice volta ao estado inicial em `tenantContextReset` e `sessionEnded` (eventos
  existentes). Os thunks usam o `RequestScope` existente (abortado na troca e no fim da sessão) e
  comparam `tenantContextVersion` antes e depois da chamada, rejeitando com
  `{ discarded: true }`, como `loadIdentity`. Entre consultas da mesma loja, o slice só aceita o
  resultado do último pedido de página (`meta.requestId`), para cliques rápidos em
  anterior/próxima.
- **Rationale**: reaproveita o mecanismo testado da Etapa 3 (Princípio III) sem acoplamento novo;
  o `SessionGate` já remonta a página ao confirmar a nova loja, descartando diálogos.
- **Alternatives considered**: `AbortController` por componente (não cobre thunks iniciados antes
  da troca); só versão de contexto (não resolve ordem entre páginas da mesma loja).

## R4. Porta `CategoryGateway` e tradução de respostas

- **Decision**: porta na camada de aplicação com `list`, `create`, `update` e `remove`, que nunca
  lança e devolve `Result<T, CatalogError>`. A implementação HTTP usa `createAuthorizedClient`
  com os tipos gerados de `openapi-admin-catalog.yaml` e um mapa de status por operação; status
  não documentado vira `unexpected`; `TypeError` do `fetch` vira `network`; `AbortError` é
  descartado pelo thunk. Corpo de erro (`error.code`/`message`) não é usado para decidir.
- **Rationale**: mesmo padrão do `httpIdentityGateway` (Princípio II); o servidor devolve só
  `validation_error`, `not_found` e `conflict` genéricos para categorias
  (`presentation/api_error.rs`), sem distinguir causas.
- **Alternatives considered**: lançar exceções (espalha `try/catch` pela UI); usar a mensagem do
  servidor (inglês e genérica; spec decide textos próprios).

## R5. `404` ambíguo na edição

- **Decision**: no `PUT`, o backend responde `404` tanto quando a categoria não existe na loja
  quanto quando a categoria pai informada não existe (chave estrangeira → `NotFound`). Depois de
  um `404` na edição, o painel recarrega o índice: se a categoria editada ainda existir, trata
  como "categoria pai não disponível" (mantém o formulário e as opções atualizadas); se não
  existir, ou se o índice falhar ou estiver truncado sem ela, trata como "categoria não
  disponível" (fecha o diálogo e recarrega a lista). Na criação, `404` sempre significa pai
  indisponível. Na exclusão, `404` significa categoria indisponível.
- **Rationale**: cumpre FR-016 sem presumir endpoint novo (Princípio II) e sem revelar dados de
  outra loja.
- **Alternatives considered**: sempre fechar o diálogo (perde dados quando só o pai sumiu);
  pedir ao backend códigos distintos (registrado como melhoria, fora desta etapa).

## R6. `422` genérico

- **Decision**: o servidor não distingue ciclo, pai igual à própria categoria e slug que se
  reduz a vazio. Mensagens por operação:
  - criação: "Não foi possível salvar. Verifique o nome e o slug.";
  - edição com pai alterado: "Não foi possível salvar. Uma categoria não pode ficar dentro de
    si mesma nem de uma descendente; verifique também o slug." e o índice é recarregado para
    atualizar as opções;
  - edição sem pai alterado: mesma mensagem da criação.
- **Rationale**: FR-015 exige a explicação de ciclo quando a pai está envolvida; o filtro de
  descendentes (R8) já evita a maioria dos casos.
- **Alternatives considered**: analisar `error.message` do servidor (frágil, em inglês).

## R7. Resultado incerto, `401` em mutação e repetição

- **Decision**:
  - `network` (sem resposta) e `unexpected` (status não documentado, como `500`) em
    criação/edição/exclusão são **resultado incerto**: o painel não repete, avisa que a operação
    pode ter sido aplicada, recarrega página e índice e mantém o formulário para nova tentativa
    explícita (FR-019).
  - `503` é resposta definitiva de indisponibilidade (transação desfeita no backend): mensagem
    de indisponibilidade, dados mantidos, sem aviso de incerteza.
  - `401` em mutação: o cliente autorizado já tenta renovar a sessão uma vez e não repete
    mutações. Se a sessão continuar ativa (renovada ou com falha transitória da renovação), o
    painel informa "Não foi possível confirmar sua sessão. Envie novamente." mantendo os
    dados; se a renovação foi recusada, a sessão termina e o `SessionGate` leva ao login.
  - Consultas (`GET`) seguem a repetição única após renovação já existente no cliente.
  - Envio duplo é impedido desabilitando a confirmação enquanto há envio em andamento.
- **Rationale**: Princípio V e FR-019/FR-020; reaproveita a política de 401 do ADR-014 sem
  alterá-la.
- **Alternatives considered**: repetir `POST` após falha de rede (pode duplicar categoria; o
  contrato não oferece `Idempotency-Key` para categorias).

## R8. Índice completo, opções de pai e descendentes

- **Decision**: thunk `loadCategoryIndex` percorre `GET /categories?limit=100&offset=…` até uma
  página com menos de 100 itens ou até 10 páginas (teto de 1.000; `truncated = true` quando a
  décima página vem cheia). Carrega ao abrir a área, após cada mutação confirmada, após
  resultado incerto e após `404`/`422` de edição. Funções puras do domínio calculam:
  `descendantIds`, `parentOptions` (exclui a própria e descendentes conhecidas; ordena por nome
  com `localeCompare('pt-BR')`), `filterParentOptions` (contém, sem diferenciar maiúsculas e
  acentos) e `parentLabel` (nome do pai ou indicação neutra). O pai atual de uma categoria em
  edição permanece entre as opções mesmo fora do índice carregado.
- **Rationale**: a API não tem busca nem total (Clarifications Q5); funções puras são testáveis
  sem framework. A falha do índice não impede a lista (nomes de pai ficam neutros) nem o envio
  sem pai ou com o pai atual.
- **Alternatives considered**: carregar opções só ao abrir o diálogo (nomes de pai na lista
  ficariam indisponíveis); sem teto (consultas ilimitadas).

## R9. Paginação na URL

- **Decision**: rota `/categorias` no grupo `(painel)`, com `?pagina=N` (1 = primeira; ausente
  equivale a 1). `parsePageParam` aceita só inteiros decimais ≥ 1; outros valores exibem a
  primeira página e normalizam o endereço com `router.replace`. Tamanho da página 25
  (`offset = (N-1) * 25`). Há próxima página quando a atual vem com 25 itens. Página além do fim
  (vazia com N > 1) mostra o aviso de fim com link para a primeira página. Navegação com
  `router.push(..., { scroll: false })`; o componente que lê `useSearchParams` fica dentro de
  `<Suspense>` (documentação do Next 16 instalada, seção *Prerendering*). Após criar, o painel
  vai para a página 1 (a nova categoria aparece primeiro, ordem do servidor); após editar,
  permanece; após excluir, recarrega e, se a página ficar vazia com N > 1, usa
  `router.replace` para N-1 (FR-027). Na troca de loja, a lista volta à página 1.
- **Rationale**: Clarifications Q4 e FR-003/FR-003a; padrão de `useSearchParams` já usado em
  `/login`.
- **Alternatives considered**: página em memória (descartada na clarificação); "carregar mais"
  (não é paginação navegável).

## R10. Diálogos e campo de pai

- **Decision**: componente compartilhado `src/shared/ui/Dialog.tsx` (papel `dialog`,
  `aria-modal`, título e descrição associados, foco inicial no primeiro campo, `Tab` preso no
  diálogo, `Escape` pede fechamento e o foco volta ao elemento que o abriu), usado pelo
  formulário de categoria e pela confirmação de exclusão. O formulário registra-se com
  `useUnsavedChanges` (Etapa 3); fechar com alterações chama `useConfirmDiscard`. O campo de pai
  é um `input` de filtro rotulado acima de um `select` nativo com "Sem categoria pai" e as
  opções filtradas (a opção selecionada sempre visível). O `ConfirmDiscardDialog` existente não
  é refatorado nesta etapa.
- **Rationale**: Clarifications Q3 e FR-007a/FR-023; controles nativos são acessíveis e
  testáveis sem dependência nova (Princípio VII).
- **Alternatives considered**: `<dialog>` nativo (comportamento de `showModal` limitado no
  jsdom dos testes); combobox ARIA próprio (mais código e riscos de acessibilidade);
  `<datalist>` (devolve texto, não identificador).

## R11. Navegação e permissões

- **Decision**: nova área `{ id: 'categories', label: 'Categorias', href: '/categorias',
  requiredPermission: 'catalog.products.read' }` em `ADMIN_AREAS`, com ícone `FolderTree`
  (lucide). A página verifica `catalog.products.read` na loja ativa e exibe o `AccessDenied`
  existente sem disparar consultas; ações de escrita dependem de `catalog.products.write`.
  `403` em qualquer operação despacha `handleForbidden` (recarrega permissões, Etapa 3) e exibe
  aviso de permissão insuficiente mantendo os dados.
- **Rationale**: ADR-003 (não há permissão específica de categorias); Princípio I.
- **Alternatives considered**: esconder a rota sem aviso (acesso direto ficaria sem resposta).

## R12. Mensagens e textos

- **Decision**: função pura `categoryErrorMessage(operation, error, context)` em
  `src/catalog/ui/categoryMessages.ts` concentra os textos em português; nomes e slugs são
  renderizados como texto pelo React (sem `dangerouslySetInnerHTML`). Mensagens de sucesso e de
  falha da página vão para uma região `role="status"`; erros de campo usam `aria-invalid` e
  `aria-describedby`.
- **Rationale**: testável de forma isolada; FR-023/FR-024.

## R13. Estratégia de testes (TDD)

- **Decision**: ordem domínio → gateway (fetch falso) → thunks (gateway falso) → slice/selectors
  → componentes (jsdom, `renderWithStore` com gateway falso e `next/navigation` simulado). Cada
  teste é escrito antes e precisa falhar. Cobertura obrigatória: permissões (leitura, escrita,
  nenhuma), troca de loja com resposta atrasada, cada erro da API por operação, carregamento,
  lista vazia, fim da paginação, endereço inválido, envio duplo, resultado incerto, 320 px
  (classes sem largura fixa; verificação visual no quickstart). Integração real pelo
  [quickstart](quickstart.md) contra o backend local.
- **Rationale**: Princípios VI e VIII.

## Lacunas registradas (sem bloquear a etapa)

- O contrato não documenta `503` nas rotas de categorias, mas o backend o devolve
  (`Storage → Unavailable`); o gateway o trata como `unavailable`.
- `404` e `422` não distinguem a causa (R5, R6). Melhoria sugerida ao backend: códigos
  específicos (`parent_not_found`, `category_cycle`).
