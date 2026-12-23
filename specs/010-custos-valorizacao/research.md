# Research: Custos e valorização do estoque (Etapa 12)

Decisões técnicas para o plano. Cada item: decisão, justificativa e alternativas.

## R1 — Dois domínios novos: `costing` e `valuation`

- **Decisão**: criar `frontend/src/costing/` (contexto Costing do backend: custo estimado, custo
  padrão, resumo do produto e taxa de overhead) e `frontend/src/valuation/` (valorização do
  Inventory: saldo valorizado, histórico valorizado, valorização inicial, reavaliação e lista da
  loja, para variantes e materiais).
- **Justificativa**: o ADR-018 coloca a valorização no Inventory e o ADR-022 o custeio no Costing;
  permissões, contratos e códigos de erro são distintos (`inventory.costs.read` × `costing.*`).
  Um domínio `valuation` único para os dois tipos de item evita duplicar regras entre `inventory` e
  `materialStock`, pois as rotas e os esquemas são simétricos (`ItemValuation`, `ValuationEntry`).
- **Alternativas**: estender `inventory` e `materialStock` (duplicaria a lógica e misturaria custo
  em slices sem custo, aumentando o risco de vazamento); um domínio único "custos" (misturaria dois
  contratos, dois conjuntos de permissões e dois mapas de erro).

## R2 — Tipos gerados

- **Decisão**: `npm run api:generate` passa a gerar `src/api/generated/costing.ts` a partir de
  `docs/openapi-admin-costing.yaml` (v1.1.0, sem alterar o contrato). As rotas de valorização já
  estão em `src/api/generated/inventory.ts` (v1.3.0). O workflow `.github/workflows/frontend.yml` e
  o bloco de gates do `frontend/AGENTS.md` passam a verificar `costing.ts`.
- **Justificativa**: Princípio II; mesmo procedimento da etapa 11 (`engineering.ts`).

## R3 — Exibição de valores: seis casas para custos, duas para BRL, sem arredondar

- **Decisão**: novo módulo puro `frontend/src/shared/domain/decimalDisplay.ts` com
  `formatFixedDecimal(text, places)` (agrupa milhar com ".", vírgula decimal, **completa** a fração
  com zeros à direita até `places`; se o texto já tiver mais casas que `places`, mostra todas, sem
  cortar nem arredondar; preserva o sinal com "−" U+2212), `formatCost(text)` = 6 casas,
  `formatMoney(text)` = `R$ ` + 2 casas, `formatPercent(text)` = 2 casas + " %". Valores nulos são
  tratados por quem chama ("Indisponível", "Sem custo", "—").
- **Justificativa**: o aceite pede "custos unitários com seis casas e valores em BRL com duas, sem
  arredondamento no cliente". Completar com zeros não altera o valor; cortar ou arredondar alteraria.
  `formatDecimalText` (materiais) remove zeros à direita e serve a quantidades, não a custos;
  `formatBrl` (preço) não aceita sinal negativo, necessário em margens e variações.
- **Alternativas**: reaproveitar `formatDecimalText` (mostraria "33,33" para "33.330000", contra o
  aceite); `Intl.NumberFormat` (proibido: ponto flutuante).

## R4 — Validação de entradas decimais

- **Decisão**: usar `parseDecimalInput` (`shared/domain/decimalInput.ts`) com `maxFractionDigits`
  6 para custo unitário e taxa de overhead e 2 para valor em estoque. A taxa de overhead tem limite
  de parte inteira de 9 dígitos (máximo 999.999.999,999999); o custo unitário e o valor seguem os
  padrões `UnitCost`/`Money` do contrato (sem sinal). Casas a mais são recusadas, nunca
  arredondadas. O texto enviado é o normalizado (ponto decimal, sem milhar).
- **Justificativa**: mesmo analisador das etapas 6, 8, 9 e 11 (vírgula/ponto, milhar), Princípio V.

## R5 — Idempotência por intenção

- **Decisão**: fixar padrão, incluir taxa de overhead, valorizar saldo e reavaliar geram a
  `Idempotency-Key` (UUID, `deps.newIdempotencyKey`) quando o diálogo confirma pela primeira vez;
  a chave fica no estado local do diálogo junto com o corpo enviado. "Tentar de novo" após resultado
  incerto (rede, `5xx`, `503`) reutiliza a mesma chave e o mesmo corpo; alterar qualquer campo
  descarta a chave; fechar o diálogo descarta a intenção. Cancelar taxa não exige chave (o contrato
  não a define; a operação é idempotente no servidor). Respostas `200` de repetição (valorização)
  são sucesso. Nada é repetido automaticamente, nem após `401` (o cliente HTTP só repete `GET`).
- **Justificativa**: Princípio V; padrão de `engineering/domain/versionIntent.ts` e
  `materialStock/domain/materialIntent.ts`.

## R6 — Mapas de erro por operação

- **Decisão**: cada domínio tem seu `*Error` (`kind`: `unauthenticated`, `forbidden`, `not_found`,
  `validation`, `conflict`, `unavailable`, `network`, `unexpected`) e um mapa de status por
  operação, aceitando só os códigos `409` refinados documentados na operação:
  - fixar padrão: `incomplete_estimate`, `no_current_specification`, `archived_variant`,
    `idempotency_key_reused`;
  - incluir taxa: `rate_not_after_latest`, `rate_before_today`, `idempotency_key_reused`;
  - cancelar taxa: `rate_already_effective`;
  - valorização inicial e reavaliação: o contrato de estoque não enumera códigos `409`; o painel
    guarda o `code` recebido só para escolher entre as mensagens próprias conhecidas
    (`already_valued`/`no_stock`/`not_valued`/`idempotency_key_reused`, se vierem) e, para
    qualquer outro código, usa a mensagem genérica "Não foi possível registrar: o estado do item
    mudou. Recarregue e tente de novo."; a mensagem da API (inglês) não é exibida.
    `429` em rotas sem `Retry-After` documentado → `unexpected`. Resposta fora do formato →
    `unexpected`.
- **Justificativa**: Princípio II (sem presumir códigos), decisão D19 da etapa 11 (mensagens em
  português, não a da API).

## R7 — Nomes de material, centro e máquina na composição

- **Decisão**: a página de custo e o snapshot carregam os índices de materiais, centros e máquinas
  com os thunks já existentes de `engineering/application/referenceThunks.ts`
  (`loadMaterialReferences`, `loadWorkCenterReferences`, `loadMachineReferences`) e o slice
  `specificationReferences`, só quando o membro tem `materials.read` / `resources.read`. Sem nome
  disponível, mostra o identificador abreviado (8 primeiros caracteres), como na etapa 11. A lista
  de materiais da loja (`/custos/estoque`) usa o mesmo índice de materiais.
- **Justificativa**: reuso sem nova consulta nem novo slice; o slice já é limpo na troca de loja.
- **Alternativas**: novo slice de referências em `costing` (duplicação).

## R8 — Rotas

- **Decisão**:
  - `/produtos/[produtoId]/variantes/[varianteId]/custo` — custo da variante (estimativa, padrão
    vigente, margens, histórico de padrões com `?pagina=N`);
  - `/produtos/[produtoId]/variantes/[varianteId]/custo/padroes/[padraoId]` — snapshot;
  - `/custos` — página inicial da área "Custos" com links para as páginas permitidas;
  - `/custos/estoque` — estoque valorizado da loja (materiais), `?pagina=N&custo=com|sem`;
  - `/custos/overhead` — taxa de overhead, `?pagina=N`.
    A área "Custos" entra em `ADMIN_AREAS` com `anyOfPermissions: ['costing.read',
'inventory.costs.read']`; a página de estoque valorizado também exige `inventory.stock.read`
    (verificada na página). As páginas de estoque existentes não mudam de rota.
- **Justificativa**: clarify de 2026-12-21; páginas da variante seguem o padrão de estoque e ficha.
- **Observação**: `navigationAreas` só aceita "qualquer de"; um membro com `inventory.costs.read`
  sem `inventory.stock.read` (`procurement_manager`) veria a área. Para não oferecer área vazia,
  `AdminArea` ganha o campo opcional `anyOfPermissionSets` (lista de conjuntos; a área aparece se o
  membro tiver todas as permissões de algum conjunto), usado só pela área "Custos":
  `[['costing.read'], ['inventory.costs.read', 'inventory.stock.read']]`. As áreas existentes não
  mudam.

## R9 — Snapshot acessado pela variante errada

- **Decisão**: a página do snapshot carrega `GET /standard-costs/{id}` e compara `variant_id` com
  o `[varianteId]` da rota; divergente → "Este custo padrão não está disponível." (como versão de
  outra variante na etapa 11). Também confere que a variante pertence ao produto pela consulta já
  usada nas páginas da variante (`loadProduct`/`locateVariant` do catálogo).

## R10 — Estado da taxa de overhead na lista

- **Decisão**: o estado exibido combina o campo `status` da API com a taxa vigente devolvida por
  `GET /overhead-rates/effective` (sem data): "Cancelada" (`status = cancelled`), "Vigente" (`id`
  igual ao da taxa vigente), "Futura" (ativa e `effective_from` maior que a data de referência) e
  "Encerrada" (ativa, anterior à vigente). A data de referência é o campo `date` devolvido por
  `GET /overhead-rates/effective` (hoje em UTC no servidor), nunca o relógio do cliente; ela só
  orienta a exibição e a oferta do botão "Cancelar", e a decisão é do backend (`409
rate_already_effective`). O fim derivado de cada taxa ativa é o `effective_from` da próxima
  taxa ativa na lista (a lista vem em ordem crescente); como a lista é paginada, a última taxa da
  página consulta a primeira da página seguinte só se houver próxima página — para simplificar, o
  painel carrega o histórico em páginas de 25 e, quando a última taxa ativa da página não tem
  sucessora na página, mostra o fim como "—" se `hasNext` for verdadeiro, e "Sem fim" se não houver
  próxima página.
- **Justificativa**: ADR-022 (fim derivado; vigência pelo backend); Princípio I.

## R11 — Resumo do produto e coluna "Custo"

- **Decisão**: `VariantTable` recebe a propriedade opcional `renderCost` (coluna "Custo"), no
  mesmo padrão de `renderStock`/`renderSpecification`, sem mudar o comportamento sem ela. A página
  do produto (`ProductDetailScreen`/`ProductVariantsSection`) passa `renderCost` com
  `VariantCostCell` (link "Custo de {SKU}") e monta a seção `ProductCostSummarySection` só com
  `costing.read`. A seção carrega `GET /products/{id}/cost-summary` ao montar.

## R12 — Valorização nas páginas de estoque

- **Decisão**: componente `ItemValuationSection` (domínio `valuation`, UI) recebe `itemKind`,
  `itemId`, unidade/rotulagem e permissões, e é montado abaixo do histórico de movimentos em
  `VariantStockScreen` e `MaterialStockScreen` só com `inventory.stock.read` +
  `inventory.costs.read`. Carrega `GET .../valuation` e `GET .../valuation/entries` (25 por página,
  paginação local da seção com "Mais antigos"/"Mais recentes"). Ações "Valorizar saldo" e
  "Reavaliar" com `inventory.stock.adjust` + `inventory.costs.read`. Após registrar um movimento
  manual na mesma página, a seção recarrega a valorização (o movimento muda valor e custo médio).
  Para material, as unidades habilitadas da valorização inicial vêm do material já carregado na
  página (unidade-base + conversões), via `loadMaterialUnits` se necessário.
- **Rótulos de motivo**: reutiliza `reasonLabel` (variante) e `materialReasonLabel` (material).

## R13 — Lista da loja: totais gerais e lista de materiais

- **Decisão**: `/custos/estoque` faz duas consultas: `GET /valuation?limit=1` (sem filtros) para os
  totais gerais da loja (total, valorizados, sem custo), e `GET
/valuation?item_kind=material[&has_cost=…]&limit=25&offset=…` para a lista de materiais. A
  página exibe os totais gerais e, acima da lista, uma nota "O valor por variante está no estoque
  de cada variante e no resumo de custo do produto.". Lacuna registrada em `decisoes-autonomas.md`
  e no plano do Admin: a lista da loja não identifica variantes.
- **Justificativa**: clarify; `totals` cobre "all matching items", então o filtro por tipo mudaria
  os totais gerais.

## R14 — Troca de loja e sessão

- **Decisão**: os slices `variantCosts`, `overheadRates` (costing) e `valuations` (valuation)
  reagem a `tenantContextReset` e `sessionEnded` voltando ao estado inicial; thunks usam `settle`
  (descarte por versão de contexto). As páginas de custo da variante e de snapshot voltam a
  `/produtos` após a troca (hook `useLeaveAfterTenantSwitch`, já existente na engenharia,
  reaproveitado por importação, sem mover o arquivo). As páginas da área "Custos" permanecem e recarregam
  com a nova loja.

## R15 — Datas

- **Decisão**: `created_at`, `cancelled_at`, `occurred_at` exibidos no fuso da loja por
  `formatOccurredAt`; `effective_from` e `reference_date` (datas) exibidos como dia
  `DD/MM/AAAA` por manipulação de texto, sem `Date` (evita mudar o dia por fuso).
