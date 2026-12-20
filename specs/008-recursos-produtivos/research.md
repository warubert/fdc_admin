# Research: Recursos produtivos (Etapa 10)

Decisões técnicas da etapa. Cada item: decisão, justificativa e alternativas.

## R1 — Domínio e slices

- **Decisão**: novo domínio `frontend/src/resources/` (domain/application/infrastructure/state/ui),
  com cinco slices registrados em `combineSlices`: `workCenters`, `machines`, `jobFunctions`,
  `employees` e `resourceRates`. Cada slice de recurso guarda a página da lista (itens, página,
  filtro, `hasNext`, estado de carga, `requestId`), o índice de opções quando aplicável e, para
  centros e máquinas, o recurso aberto. `resourceRates` guarda o histórico completo e a taxa
  vigente do recurso aberto, indexados por `{ kind: 'work_center' | 'machine', id }`.
- **Justificativa**: mesmo desenho de `materials` (dois slices, um por agregado); o ADR-019 trata
  centros, máquinas, funções e colaboradores como agregados distintos; os colaboradores ficam num
  slice próprio, limpo e consultado só com `resources.employees.read` (Princípio IV). As taxas
  têm ciclo de vida próprio (imutáveis, append-only, com idempotência) e servem às duas páginas.
- **Alternativas**: um único slice `resources` (mistura dados pessoais com cadastros e cresce
  demais); taxas dentro dos slices de centro e máquina (duplica a lógica de histórico,
  idempotência e cancelamento).

## R2 — Modelo de erro com códigos refinados de `409`

- **Decisão**: `resources/domain/resourceError.ts` define
  `ResourceError { kind: CatalogErrorKind; reason?: ResourceConflictReason }`, com
  `ResourceConflictReason = 'duplicate_code' | 'duplicate_name' | 'duplicate_registration_code' |
'inactive_reference' | 'rate_not_after_latest' | 'rate_before_today' | 'inactive_resource' |
'idempotency_key_reused' | 'rate_already_effective'`. O gateway lê `error.code` do corpo do
  `409` e só o aceita se estiver no conjunto de códigos documentados **daquela operação**; código
  ausente ou desconhecido vira `conflict` sem `reason`. `catalogThunkCreator` e `settle` ganham um
  parâmetro de tipo de erro opcional (`E extends { kind: CatalogErrorKind } = CatalogError`), sem
  mudar o comportamento nem as assinaturas usadas hoje.
- **Justificativa**: o contrato documenta códigos por operação (Princípio II); reaproveitar o
  criador de thunks preserva o descarte por versão de contexto e o tratamento de `403` já testados
  (SOLID: extensão sem mudar comportamento existente).
- **Alternativas**: ampliar `CatalogConflictReason` com códigos de recursos (mistura domínios);
  copiar `settle` para o domínio novo (duplica regra de tenant).

## R3 — Infraestrutura HTTP

- **Decisão**: quatro gateways (`httpWorkCenterGateway`, `httpMachineGateway`,
  `httpJobFunctionGateway`, `httpEmployeeGateway`) sobre o cliente `openapi-fetch` tipado por
  `src/api/generated/resources.ts`; um módulo `resourcesHttp.ts` com o mapa de status por
  operação e a leitura do código refinado, reaproveitando `attempt`, `isRecord` e `COMMON_ERRORS`
  de `catalog/infrastructure/catalogHttp`. DTOs validados por funções `isXDto` em
  `resourceDto.ts`; resposta fora do formato → `unexpected` (FR-027). As taxas ficam nos gateways
  de centro (labor-rates) e de máquina (rates).
- **Justificativa**: mesmo padrão de `materials/infrastructure`; um gateway por agregado mantém
  as portas pequenas (ISP).
- **Alternativas**: um gateway único de recursos (porta grande demais, difícil de falsificar nos
  testes).

## R4 — Analisador de valor de taxa

- **Decisão**: `resources/domain/rateValue.ts` com `parseRateInput(text)` sobre
  `parseDecimalInput` (`maxFractionDigits: 6`, `dotThreeDigits: 'ambiguous'`, como o custo
  unitário da etapa 7) e checagem extra de no máximo 9 dígitos inteiros (`too_large`), produzindo
  texto que casa com `^[0-9]{1,9}(\.[0-9]{1,6})?$`. Zero aceito. Erros: `required`, `negative`,
  `invalid`, `too_many_decimals`, `too_large`, `ambiguous_dot`.
- **Justificativa**: mesma regra de entrada do projeto para custos de seis casas; o limite de 9
  dígitos inteiros vem do contrato e do ADR-019 (999.999.999,999999).
- **Alternativas**: aceitar "1.234" como milhar (ambíguo com decimal de três casas; recusado nas
  etapas 7 e 9).

## R5 — Formatação e soma exatas

- **Decisão**: `formatRateBrl("25.5")` → "R$ 25,50": usa `formatDecimalText` de
  `materials/domain/conversion` (formato brasileiro por texto) e completa a fração até duas casas
  sem remover casas significativas (até seis). A prévia do total da máquina usa `addDecimalText`
  de `materialStock/domain/decimalText` (BigInt escalado) sobre os três textos já normalizados.
  Nenhum `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` em
  `frontend/src/resources`.
- **Justificativa**: Princípio V; reaproveita funções puras testadas.
- **Alternativas**: `Intl.NumberFormat` (passa por número de ponto flutuante).

## R6 — Datas civis e "hoje" em UTC

- **Decisão**: `resources/domain/civilDate.ts`: `utcToday(nowMs)` → `AAAA-MM-DD` a partir do
  `clock.now()` já presente em `StoreDeps` (via `new Date(nowMs).toISOString().slice(0, 10)`);
  `isCivilDate` (formato e data real, entre 2000-01-01 e 9999-12-31); `formatCivilDate` →
  `DD/MM/AAAA` por texto, sem fuso; `previousDay(date)` por aritmética de calendário em UTC
  (`Date.UTC`), usada no fim derivado. Comparação de datas civis por texto (ordem lexicográfica
  de `AAAA-MM-DD`). O campo de data é `<input type="date">`, cujo valor já é `AAAA-MM-DD`.
  `cancelled_at` (instante) é exibido com `formatOccurredAt` de `inventory/domain/stockFormat`.
- **Justificativa**: o servidor usa data civil e "hoje" em UTC (ADR-019; clarify); o relógio
  injetado torna os testes determinísticos.
- **Alternativas**: data local do navegador (recusada no clarify); biblioteca de datas
  (dependência sem necessidade, Princípio VII).

## R7 — Histórico completo, fim derivado e situação

- **Decisão**: a seção de taxas carrega o histórico inteiro em páginas de 100 (`limit=100`,
  ascendente) até uma página incompleta, com teto de 10 páginas (1.000 taxas) e aviso quando o
  teto é atingido; em paralelo consulta `GET .../effective?date=<hoje UTC>`. Funções puras em
  `resources/domain/rateTimeline.ts`: `rateTimeline(rates, today)` → linhas com `endsOn`
  (véspera do início da próxima taxa não cancelada; `null` = sem fim; canceladas sem fim) e
  `situation` (`cancelled`; `future` se início > hoje; `current` se é a última não cancelada com
  início ≤ hoje; `ended` caso contrário); `minimumStart(rates, today)` → data mínima sugerida
  (dia seguinte ao início da última não cancelada e, se houver taxa, no mínimo hoje; sem taxa,
  2000-01-01); `isCancellable(row)` = não cancelada e início > hoje. A tela pagina as linhas em
  25 por página localmente. A taxa vigente exibida é a do servidor; a situação "Vigente" no
  histórico é derivada e, se divergir, prevalece a resposta do servidor no destaque.
- **Justificativa**: o fim derivado depende da próxima taxa, que pode estar em outra página
  (FR-012); históricos reais têm poucas taxas por recurso; a taxa vigente do servidor evita
  reimplementar a regra como fonte da verdade (Princípio I).
- **Alternativas**: paginar no servidor e omitir o fim nas bordas (informação incompleta);
  derivar a taxa vigente só no cliente (duplicaria a autoridade do servidor).

## R8 — Idempotência da inclusão de taxa

- **Decisão**: `resources/domain/rateIntent.ts` com `RateIntent { key, ownerKind, ownerId,
request }`, `sameRateRequest` (compara valores normalizados e data) e
  `nextRateIntent(previous, request, newKey)` — mesma regra das etapas 7 e 9. A chave vem de
  `newIdempotencyKey` (já em `StoreDeps`) por um thunk `issueRateIdempotencyKey`. A intenção vive
  no estado local do diálogo (não no store) e é descartada ao fechar, ao trocar de loja e após
  sucesso; em `idempotency_key_reused`, a próxima tentativa usa chave nova. O envio nunca é
  repetido automaticamente, nem após `401` (o cliente autenticado só repete `GET`).
- **Justificativa**: Princípio V; padrão já validado em produção local nas etapas 7 e 9.
- **Alternativas**: chave por clique (duplicaria taxas num resultado incerto).

## R9 — Índice de opções (centros e funções)

- **Decisão**: `loadWorkCenterIndex` e `loadJobFunctionIndex` carregam todos os itens (sem filtro
  de estado) em páginas de 100 até a última, com teto de 10 páginas (aviso acima do teto). O
  formulário de máquina oferece só os centros ativos e mantém a referência atual inativa como
  opção marcada "(inativo)"; o filtro por centro da lista de máquinas usa o mesmo índice (todos
  os estados); a página da máquina carrega o índice de centros (o membro tem `resources.read`) para
  indicar centro inativo e alimentar o formulário de edição.
  Mesmo desenho para funções no formulário de colaborador. O índice de funções só é consultado
  com `resources.read`; sem ela, o formulário de colaborador informa que é preciso permissão para
  consultar funções (FR-020).
- **Justificativa**: o mesmo índice atende formulário, filtro e indicação de inativo; teto igual
  ao das categorias (etapas 4 e 8).
- **Alternativas**: índice só de ativos (não permite marcar a referência atual inativa nem
  filtrar por centro inativo).

## R10 — Navegação "qualquer de"

- **Decisão**: `AdminArea` ganha `anyOfPermissions?: readonly string[]` (exibe a área se a loja
  tiver ao menos uma); `requiredPermission` continua como está para as áreas existentes. A área
  "Recursos" (`/recursos`) usa `anyOfPermissions: ['resources.read', 'resources.employees.read']`.
  Dentro da área, `resources/domain/resourceAreas.ts` lista as quatro entradas com sua permissão
  de leitura; `ResourcesNav` mostra só as permitidas e `/recursos` leva à primeira permitida (ou à
  mensagem de permissão).
- **Justificativa**: menor mudança que atende FR-001 sem alterar áreas existentes; regra pura
  testável em `identity/domain/navigation`.
- **Alternativas**: duas áreas separadas (recusada no clarify).

## R11 — Rotas e telas

- **Decisão**: rotas client-side no padrão das existentes (página com `Suspense` + tela):
  `app/(painel)/recursos/page.tsx`, `recursos/centros/page.tsx`,
  `recursos/centros/[centroId]/page.tsx`, `recursos/maquinas/page.tsx`,
  `recursos/maquinas/[maquinaId]/page.tsx`, `recursos/funcoes/page.tsx` e
  `recursos/colaboradores/page.tsx`. Página e filtros por `?pagina=N&estado=ativo|inativo` (e
  `&centro=<id>` nas máquinas), lidos com as funções de paginação existentes. Identificador
  inválido (não UUID) mostra "Este recurso não está disponível." sem consulta. Antes de escrever
  rotas, ler `node_modules/next/dist/docs/` (App Router, `useSearchParams`, `Suspense`).
- **Justificativa**: espelha `/materiais`; o clarify define páginas próprias só para centros e
  máquinas.

## R12 — Troca de loja e saída da página de detalhe

- **Decisão**: os cinco slices reagem a `tenantContextReset` e `sessionEnded` voltando ao estado
  inicial; `workCenters` e `machines` ligam `listRequired` na troca, e a página de detalhe volta à
  lista correspondente; as listas descartam o sinal ao montar (correção D17 da etapa 8, para não
  repetir o defeito). Respostas atrasadas são descartadas por `settle` (versão de contexto) e
  `requestId`. Diálogos abertos participam de `useUnsavedChanges`.
- **Justificativa**: Princípio III; reaproveita o mecanismo validado em `materials`.

## R13 — Proteção de dados de colaboradores

- **Decisão**: nenhum `console` em `frontend/src/resources`; nome e matrícula não entram em
  endereços (sem busca por nome), mensagens técnicas ou rótulos de erro; mensagens de conflito
  não repetem o valor digitado; o slice `employees` só é preenchido por thunks executados com
  `resources.employees.read`, e a tela não monta sem a permissão. Teste verifica que, sem a
  permissão, o gateway de colaboradores não é chamado.
- **Justificativa**: Princípio IV, ADR-019 (auditoria e logs sem dados de colaborador), aceite da
  etapa.

## R14 — Tipos gerados e CI

- **Decisão**: acrescentar `openapi-typescript ../docs/openapi-admin-resources.yaml -o
src/api/generated/resources.ts` ao `api:generate`, o arquivo ao `git ls-files --error-unmatch`
  do workflow `.github/workflows/frontend.yml` e às instruções de `frontend/AGENTS.md`.
- **Justificativa**: Princípio II e FR-030; mesmo procedimento da etapa 8.
