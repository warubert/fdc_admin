# Research: Produtos e variantes

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Date**: 2026-12-15

Fontes: [contrato de catálogo](../../docs/openapi-admin-catalog.yaml) v1.2.0, ADR-003, ADR-004,
ADR-005, ADR-013, ADR-014, ADR-016 (backend, ciclo 15), código do backend irmão
(`../fdc_backend/src/catalog*`, `src/presentation/catalog.rs`, `src/presentation/api_error.rs`), a
[spec](../002-categorias-catalogo/spec.md) e a [pesquisa](../002-categorias-catalogo/research.md)
da Etapa 4, o código existente do frontend (`src/catalog`, `src/identity`, `src/store`) e a
documentação instalada do Next 16 (`app/api-reference/functions/use-params.md`). Não houve
itens "NEEDS CLARIFICATION" no Technical Context; as decisões abaixo resolvem lacunas de desenho
e comportamentos da API confirmados no código do backend.

## R1. Organização no domínio `catalog`

- **Decision**: os arquivos novos ficam no domínio existente `frontend/src/catalog/`, nas mesmas
  camadas (`domain`, `application`, `infrastructure`, `state`, `ui`), com prefixos `product` e
  `variant`. Produto e variante têm módulos, portas, slices e componentes próprios; a associação
  de categorias pertence ao produto (`productCategories`).
- **Rationale**: o R1 da Etapa 4 já previa a Etapa 5 no mesmo domínio; o Princípio V exige
  produto e variante distintos no estado.
- **Alternatives considered**: domínios `src/products` e `src/variants` separados (quebram o
  contexto delimitado Catalog); um único slice `catalog` (mistura conceitos e reset).

## R2. Dono de cada estado

- **Decision**:
  - Slice `products`: página da lista (itens, número, filtro, situação, erro, `requestId`,
    `firstPageRequired`), produto aberto (`current`: id, dados, situação, erro, `requestId`) e
    categorias associadas ao produto aberto (`categories`: itens, situação, erro, `requestId`),
    além de `listRequired` (sair da página do produto após troca de loja).
  - Slice `variants`: variantes do produto aberto (id do produto, página, itens, situação, erro,
    `requestId`).
  - URL: página e filtro da lista (`/produtos?pagina=N&estado=rascunho|ativo|arquivado`) e o
    produto aberto (`/produtos/{id}`).
  - Estado local: rascunhos de formulário, linhas de opção, seleção de categorias, filtro de
    texto, página **pedida** das variantes (o slice guarda a página carregada), diálogo aberto e
    mensagens de envio.
  - Aviso "Produto criado.": campo `notice` do slice `products`, gravado por
    `createProduct.fulfilled` e limpo ao ser exibido. Ele atravessa a navegação para a página do
    produto sem ir para o endereço, que o repetiria ao recarregar.
  - O índice de categorias continua no slice `categories` (Etapa 4) e é reutilizado pela
    edição de categorias do produto.
- **Rationale**: ADR-013 e o guia `design-state-ownership` do RTK instalado; a URL é dona da
  navegação; o voltar da página do produto usa a página e o filtro guardados no slice
  (FR-010a, "quando conhecidos").
- **Alternatives considered**: guardar variantes dentro de `products` (mistura conceitos);
  página das variantes na URL (spec não exige; aumenta a superfície sem ganho); RTK Query (não
  adotado).

## R3. Isolamento de loja

- **Decision**: os dois slices voltam ao estado inicial em `tenantContextReset` e
  `sessionEnded`. Na troca (`reason = 'switch'`), `products` marca `firstPageRequired` (lista
  volta à página 1 sem filtro) e `listRequired` (a página do produto faz
  `router.replace('/produtos')` e despacha `productListApplied`). Os thunks usam o
  `RequestScope` e comparam `tenantContextVersion`, como na Etapa 4; consultas aceitam só o
  `requestId` mais recente.
- **Rationale**: Princípio III e US5; reaproveita o mecanismo testado das Etapas 3 e 4.
- **Alternatives considered**: deixar a página do produto mostrar "não disponível" após a troca
  (o produto da loja A, consultado na B, daria `404`; a spec pede voltar à lista).

## R4. Utilitário comum de thunks do catálogo

- **Decision**: extrair de `categoryThunks.ts` para `catalog/application/catalogThunk.ts` o
  `createCatalogThunk`, o `settle` (descarte por versão de contexto e `handleForbidden` em
  `403`) e o rejeitado de descarte, sem mudar comportamento; os thunks de categorias passam a
  importá-los, protegidos pelos testes existentes.
- **Rationale**: produto, variante e categorias precisam da mesma regra; copiar duplicaria
  código sensível de isolamento (SOLID/DRY) e a extração é a menor mudança.
- **Alternatives considered**: duplicar `settle` (divergência futura); middleware genérico
  (abstração além da necessidade).

## R5. Portas e gateways HTTP

- **Decision**: duas portas na camada de aplicação, que nunca lançam e devolvem
  `Result<T, CatalogError>`:
  - `ProductGateway`: `list`, `get`, `create`, `update`, `activate`, `archive`,
    `listCategories`, `replaceCategories`;
  - `VariantGateway`: `list`, `create`, `update`, `archive`.
  Implementações sobre `createAuthorizedClient` com os tipos gerados, mapa de status por
  operação (restante → `unexpected`, `TypeError` → `network`). Contrato detalhado em
  [contracts/product-gateways.md](contracts/product-gateways.md).
- **Rationale**: Interface Segregation (variante tem ciclo próprio e será consumida pelas
  Etapas 6 e 7); mesmo padrão do `httpCategoryGateway` (Princípio II).
- **Alternatives considered**: estender `CategoryGateway` (mistura agregados); um único
  `CatalogGateway` (interface grande demais para os testes falsos).

## R6. Conflitos refinados de variante (ADR-016)

- **Decision**: `CatalogError` ganha o campo opcional `reason?: 'duplicate_sku' |
  'duplicate_variant_combination'`, preenchido só pelo `VariantGateway` em `409`, lendo
  `error.code` do corpo. Código ausente, desconhecido ou corpo inválido → `conflict` sem
  `reason` (tratado pelo status, como o ADR-016 exige). Nenhuma outra rota lê o corpo.
- **Rationale**: FR-015; muda o R4 da Etapa 4 ("corpo não decide") apenas onde o contrato
  passou a documentar códigos; tipo de erro existente continua válido para categorias.
- **Alternatives considered**: novos `kind` (`duplicate_sku`…) — quebraria o tratamento por
  status em toda a UI; ler `message` (em inglês, não contratual).

## R7. Erros por operação e textos

- **Decision**: mapeamento confirmado no backend:
  - criar/editar produto: `409` = slug em uso; `422` = validação; editar `404` = produto
    indisponível;
  - ativar: `422` = sem variante ativa (único `422` possível, já que não há corpo); `404` =
    produto indisponível;
  - arquivar produto: sem `409`; `404` = produto indisponível;
  - criar variante: `404` = produto indisponível; editar variante: `404` = produto ou variante
    indisponível (recarrega produto e variantes para mostrar o estado real);
  - arquivar variante: `409` = última variante ativa de produto ativo; já arquivada → `204`;
  - ler/substituir categorias: `404` = produto ou alguma categoria indisponível (nenhuma
    associação alterada; recarrega produto, associações e índice);
  - `503` é definitivo; `network`/`unexpected` em mutação = resultado incerto (R8).
  Textos concentrados em `productMessages.ts` e `variantMessages.ts` (puros), com tabelas em
  [contracts/ui-routes.md](contracts/ui-routes.md).
- **Rationale**: FR-010, FR-015, FR-018, FR-019, FR-020c, FR-021, FR-022; Princípio I.
- **Alternatives considered**: mensagem do servidor (não contratual).

## R8. Resultado incerto, `401` e envio único

- **Decision**: idêntico ao R7 da Etapa 4. `network`/`unexpected` em qualquer mutação (criar,
  editar, ativar, arquivar, reativar, substituir categorias) não é repetido; o painel avisa que
  a operação pode ter sido aplicada e recarrega os dados afetados (lista, produto, variantes ou
  associações). `401` em mutação: mensagem "Não foi possível confirmar sua sessão. Envie
  novamente." se a sessão continuar; renovação recusada → login. Envio duplo impedido
  desabilitando a confirmação durante o envio. O contrato não oferece `Idempotency-Key` para o
  catálogo.
- **Rationale**: FR-023…025; Princípio V.
- **Alternatives considered**: repetir ativação/arquivamento por serem idempotentes no
  servidor — rejeitado: a constituição proíbe repetição automática de mutação ambígua.

## R9. Página do produto (`/produtos/[produtoId]`)

- **Decision**: rota dinâmica no grupo `(painel)`; `ProductDetailScreen` (Client Component) lê o
  id com `useParams`. Id que não é UUID → mensagem neutra "Este produto não está disponível."
  sem consulta. Caso contrário, carrega em paralelo produto (`GET /products/{id}`), variantes
  (página 1) e associações; `404` do produto → mesma mensagem neutra, com link para a lista,
  e as demais respostas são ignoradas. Após criar produto, `router.push('/produtos/{id}')`. O
  link "Voltar aos produtos" usa a página e o filtro guardados no slice; abrir direto volta a
  `/produtos`. A página fica dentro de `<Suspense>` como as demais (o projeto não usa
  `cacheComponents`, mas a fronteira mantém o padrão e não custa).
- **Rationale**: Clarifications (página com endereço próprio) e atualização de 2026-12-15
  (consulta individual); FR-010a/b.
- **Alternatives considered**: varredura da listagem (substituída pela consulta individual);
  passar o produto pela navegação (quebra a recarga).

## R10. Lista de produtos, filtro e paginação

- **Decision**: rota `/produtos` com `?pagina=N` e `?estado=rascunho|ativo|arquivado` (termos em
  português no endereço, traduzidos para `draft|active|archived` no domínio). Página de 25;
  há próxima quando a atual vem com 25 itens e a próxima não excede o limite de deslocamento
  (R11). Valores inválidos → `router.replace` para `/produtos` (página 1, sem filtro). Mudar o
  filtro leva à página 1. Página 1 vazia sem filtro → convite "Novo produto"; com filtro →
  "Nenhum produto neste estado."; página N > 1 vazia → aviso de fim.
- **Rationale**: FR-002…005; mesmo padrão de `useSearchParams` + `Suspense` da Etapa 4.
- **Alternatives considered**: filtro no estado local (perde-se ao recarregar, contraria FR-004).

## R11. Limite de deslocamento (10.000) — produtos e correção da Etapa 4

- **Decision**: novo módulo puro `catalog/domain/listPagination.ts` com `MAX_LIST_OFFSET =
  10_000`, `parsePageParam` (movido de `categoryPagination`, reexportado para não quebrar
  chamadas), `pageOffset(page, size)`, `isBeyondOffsetLimit(page, size)` e
  `hasNextPage(count, page, size)`. Com 25 itens, a última página permitida é a 401 (deslocamento
  10.000). Páginas acima: a tela mostra o aviso de fim sem despachar a consulta; na 401 completa,
  "Próxima página" fica desabilitada. `categoryPagination` passa a delegar para esse módulo e
  `CategoriesScreen`/`CategoryPagination` recebem a regra (História 7, FR-031).
- **Rationale**: uma única regra para as duas listas (Assumption da spec); o servidor recusaria
  com `422`, que hoje aparece como erro.
- **Alternatives considered**: tratar `422` da lista como fim (depende de erro genérico do
  servidor e faz uma consulta inútil); limitar só produtos (deixa a regressão da Etapa 4).

## R12. Variantes e opções

- **Decision**:
  - Lista de variantes paginada no estado local da página do produto (25 por página, ordem do
    servidor, ativas e arquivadas), com "Anterior/Próxima" e as mesmas regras de fim e limite.
  - Rascunho de variante: `sku` e linhas `{ rowId, name, value }`; `rowId` estável gerado pelo
    componente para as chaves do React. Validação pura: SKU obrigatório (após `trim`); nome e
    valor obrigatórios por linha; nomes repetidos comparados com `trim().toLocaleLowerCase()`
    marcam as duas linhas. O envio leva `{ sku, options: [{ name, value }] }` com o conjunto
    completo, sem `trim` (o servidor normaliza e o painel mostra o devolvido).
  - Edição oferecida só para variantes ativas (Assumption da spec); arquivadas mostram o
    estado sem ações.
  - Sugestões de nomes de opção: `datalist` com os nomes distintos das variantes carregadas
    (conveniência; o campo continua texto livre).
  - Após criar/editar/arquivar: recarrega variantes (página 1 após criar; mesma página nos
    demais) e o produto (atualiza `variant_count` e estado).
- **Rationale**: FR-011…016, FR-019; o `datalist` devolve texto, adequado a nomes livres (o
  R10 da Etapa 4 o rejeitou só para ids).
- **Alternatives considered**: cadastro de dimensões por produto (a API não tem); permitir
  editar arquivadas (Assumption da spec).

## R13. Estados e confirmações do produto

- **Decision**: função pura `productTransitions(status)`: rascunho → `activate`, `archive`;
  ativo → `archive`; arquivado → `reactivate` (mesma operação `activate`). Um único
  `ProductStatusDialog` com textos por transição mostra o nome do produto; cancelar não envia.
  Com `activeVariantCount = 0` e transição `activate`/`reactivate`, o diálogo e o cabeçalho
  mostram a orientação "É preciso ao menos uma variante ativa para ativar", mas a confirmação
  continua possível (o servidor decide; FR-018). Após `422`, a mensagem oferece "Adicionar
  variante" (abre o formulário de variante).
- **Rationale**: FR-017, FR-018; Princípio I (orienta sem decidir).
- **Alternatives considered**: desabilitar ativar sem variantes (decisão de negócio no cliente
  com dado possivelmente desatualizado).

## R14. Categorias do produto (História 6)

- **Decision**: seção "Categorias" na página do produto, alimentada por
  `loadProductCategories` (lista completa, ordem do servidor). Com escrita e leitura bem-sucedida,
  "Editar categorias" abre `ProductCategoriesDialog`: filtro por texto + lista de caixas de
  seleção sobre o índice da Etapa 4 (`loadCategoryIndex`, teto 1.000, aviso de opções
  incompletas). Funções puras em `productCategories.ts`: `selectionFrom(associated)`,
  `categoryChoices(index, associated)` (une índice e associadas fora do índice, ordena por nome
  `pt-BR`), `filterChoices` (reaproveita a normalização sem acentos de `categoryHierarchy`) e
  `toAssignment(selection)` (ids únicos, ordem estável). O envio leva sempre a lista completa
  (vazia remove todas). Falha na leitura das associações: seção mostra o erro com "Tentar
  novamente" e a edição não é oferecida. `404` no envio: mensagem de indisponibilidade sem
  alteração, recarga de produto, associações e índice; diálogo aberto com a seleção restante
  (ids que não existem mais saem da seleção ao recarregar o índice e as associações).
- **Rationale**: FR-020a…c; ADR-016 (substituição atômica); Princípio II.
- **Alternatives considered**: `select multiple` nativo (ruim em telas pequenas e para
  leitores de tela com muitas opções); combobox ARIA próprio (custo e risco).

## R15. Navegação e permissões

- **Decision**: área `{ id: 'products', label: 'Produtos', href: '/produtos',
  requiredPermission: 'catalog.products.read' }` em `ADMIN_AREAS`, com ícone `Package` do
  lucide-react; `aria-current` também para `/produtos/{id}` (a área fica ativa em sub-rotas).
  Leitura e escrita por `catalog.products.read` e `catalog.products.write`; `403` despacha
  `handleForbidden` e mostra aviso mantendo os dados.
- **Rationale**: ADR-003; mesmo padrão da Etapa 4 (R11).
- **Alternatives considered**: submenu de catálogo (não há necessidade com duas áreas).

## R16. Estratégia de testes (TDD)

- **Decision**: ordem domínio → gateways (fetch falso) → utilitário de thunk e thunks (gateways
  falsos) → slices/selectors → componentes (jsdom, `renderWithStore` com gateways falsos e
  `next/navigation` simulado, incluindo `useParams`). Cada teste escrito antes e falhando.
  Cobertura obrigatória: permissões (leitura, escrita, nenhuma), troca de loja com resposta
  atrasada na lista e na página do produto, cada erro por operação (inclusive códigos
  refinados e código desconhecido), carregamento, listas vazias, fim e limite de deslocamento,
  endereço inválido, envio duplo, resultado incerto, opções nunca removidas por omissão,
  associação com categoria fora do índice. A refatoração de R4 e R11 roda a suíte existente
  da Etapa 4 sem alterar expectativas, exceto os testes novos da História 7. Integração real
  pelo [quickstart](quickstart.md).
- **Rationale**: Princípios VI e VIII.

## Lacunas registradas (sem bloquear a etapa)

- `POST /products/{id}/archive` não documenta `409`/`422`; o backend não os produz. Qualquer
  status não documentado vira `unexpected` (resultado incerto).
- O `422` da ativação não traz código específico; o painel o interpreta como falta de variante
  ativa, a única validação da operação no backend (R7). Se o backend criar outras validações,
  pedir código refinado.
- O contrato de identidade copiado tem um ajuste local (descrição duplicada do login unificada)
  até o backend corrigir a origem; não altera tipos usados por esta etapa.
