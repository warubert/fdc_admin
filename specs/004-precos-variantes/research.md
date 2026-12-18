# Research: Preços por variante (Etapa 6)

Todas as incertezas do Technical Context foram resolvidas abaixo. Fontes: spec (Clarifications de
2026-12-18), contrato de catálogo, ADR-003/004/005/012/013/024, código do backend
(`../fdc_backend/src/pricing*`, `src/presentation/catalog.rs`) e o código da etapa 5.

## R1 — Fronteira de domínio: `pricing` separado de `catalog`

- **Decision**: criar o domínio `frontend/src/pricing/` (domain, application, infrastructure,
  state, ui), separado de `frontend/src/catalog/`. Ele reaproveita, por importação, as peças
  genéricas do catálogo: o tipo `CatalogError` (`catalog/domain/category.ts`), os auxiliares HTTP
  (`catalog/infrastructure/catalogHttp.ts`), `settle`/`DISCARDED` e o criador de thunks
  (`catalog/application/catalogThunk.ts`, que passa a exportar `catalogThunkCreator`).
- **Rationale**: a arquitetura e o ADR-005 colocam `ProductPrice` no contexto Pricing, distinto de
  Catalog; o AGENTS.md lista "preço" como domínio próprio; o Princípio V exige preço distinto de
  variante no estado. Reaproveitar o tratamento de erros evita duplicar a mesma política de
  status/descartes (SOLID, Princípio VII).
- **Alternatives**: (a) preço dentro de `catalog/` e do slice `variants` — rejeitado: mistura
  conceitos que a constituição manda separar; (b) copiar `catalogHttp`/`settle` para `pricing` —
  rejeitado: duplicação sem ganho.

## R2 — Representação do dinheiro: texto decimal, sem `number`

- **Decision**: o valor é sempre `string` no formato do contrato (`^[0-9]+(\.[0-9]{1,2})?$`).
  Análise do campo, normalização, comparação com zero, formatação "R$ 1.234,56" e valor inicial do
  campo ("129,90") são funções puras de manipulação de texto em
  `pricing/domain/money.ts`. Nenhuma chamada a `Number`, `parseFloat`, `Intl.NumberFormat` com
  número, `toFixed` ou aritmética sobre o valor.
- **Rationale**: Princípio V e aceite da etapa ("string exata, até duas casas"). `Intl.NumberFormat`
  exigiria converter para número (ou `BigInt`/string-decimal com suporte irregular).
- **Alternatives**: biblioteca decimal (decimal.js, dinero) — rejeitada: nova dependência para uma
  necessidade resolvida com ~50 linhas de funções puras testadas (Princípio VII).

## R3 — Regras de entrada (Clarification "formato BR completo")

- **Decision**: `parsePriceInput(text)` aplica, nesta ordem:
  1. remove espaços nas extremidades e um prefixo opcional `R$` (sem diferenciar maiúsculas),
     seguido de espaços; vazio → `required`;
  2. `-` inicial → `negative`;
  3. qualquer caractere fora de `[0-9.,]` → `invalid`;
  4. com vírgula: exatamente uma vírgula (mais de uma → `invalid`); à esquerda, dígitos sem ponto
     ou grupos de milhar válidos `^\d{1,3}(\.\d{3})+$` (outro uso de ponto → `invalid`); à
     direita, 1+ dígitos (vazio → `invalid`), mais de 2 → `too_many_decimals`;
  5. sem vírgula e sem ponto: inteiro;
  6. sem vírgula, com um único ponto: se houver exatamente 3 dígitos após o ponto e 1–3 dígitos
     antes, é milhar ("1.234" → "1234"); senão é decimal (mais de 2 casas → `too_many_decimals`;
     lado vazio → `invalid`);
  7. sem vírgula, com vários pontos: válido só como milhar `^\d{1,3}(\.\d{3})+$`, senão `invalid`;
  8. parte inteira: zeros à esquerda removidos (mantendo ao menos um dígito); mais de 12 dígitos →
     `too_large`;
  9. resultado: `inteiro` ou `inteiro.fração` com a fração exatamente como digitada (1–2 dígitos).
- **Rationale**: atende "129,90", "129.90", "1.234,56", "R$" e a regra do ponto + três dígitos
  definida no clarify; a fração não é preenchida nem arredondada (FR-011: "129,9" → "129.9").
  O limite de 12 dígitos inteiros é do painel (FR-010) e cabe na coluna decimal do backend.
- **Alternatives**: máscara de entrada que formata enquanto digita — rejeitada: dificulta colar
  valores e leitores de tela; `inputmode="decimal"` com `type="text"` basta.

## R4 — "Não encontrado" na consulta = "Sem preço"

- **Decision**: o gateway devolve `not_found` como erro; o thunk `loadVariantPrice` converte
  `not_found` em situação `missing` (sem preço). Os demais erros viram `failed` por linha.
- **Rationale**: o backend (`pricing/infrastructure.rs`) responde `404 not_found` quando não há
  linha de preço; a consulta só ocorre para variantes recém-listadas na loja ativa (spec,
  Assumptions). A decisão fica na camada de aplicação, não no transporte.
- **Alternatives**: consultar a variante antes para distinguir — rejeitado: não existe `GET` de
  variante individual e dobraria as chamadas.

## R5 — Validação da resposta `GET`

- **Decision**: aceitar só `{ variant_id: string igual ao pedido, amount: string no padrão do
  contrato, currency: 'BRL' }`; qualquer outra forma → `unexpected` (linha com falha).
- **Rationale**: o backend serializa `rust_decimal` como texto (feature `serde`); um número JSON
  indicaria mudança de contrato e não pode ser exibido sem passar por ponto flutuante.

## R6 — Estado: slice `prices`

- **Decision**: slice `prices` com `entries: Record<variantId, PriceEntry>` (`loading` | `priced`
  | `missing` | `failed`, com `requestId` por entrada). Limpo por `tenantContextReset`,
  `sessionEnded` e por `loadVariantPage.pending` (troca de produto, de página ou recarga da lista,
  FR-017/FR-018). Respostas com `requestId` diferente do da entrada, ou descartadas pelo `settle`,
  são ignoradas. `setVariantPrice.fulfilled` grava `priced` com o valor enviado (FR-012), sem nova
  consulta.
- **Rationale**: preço é compartilhado entre a tabela e o diálogo e precisa reagir à troca de loja
  (ADR-013, AGENTS.md "slices com dados por tenant"). O texto do campo continua estado local do
  diálogo.
- **Alternatives**: estado local na seção de variantes — rejeitado: não reagiria às ações de troca
  de loja e de sessão de forma centralizada; reconsultar após salvar — desnecessário (o `PUT` é
  substituição e o `204` confirma o valor enviado).

## R7 — Carga das consultas

- **Decision**: a seção de variantes despacha `loadVariantPrice` para cada variante da página
  carregada (até 25), em paralelo, quando a lista do produto aberto fica `ready`. Uma nova
  tentativa por linha despacha a mesma consulta só daquela variante.
- **Rationale**: o contrato só tem consulta individual; 25 requisições `GET` curtas são aceitáveis
  no painel e cada falha fica isolada (FR-004). Sem `429` documentado nas rotas do catálogo.
- **Alternatives**: carregar só ao abrir o diálogo — rejeitado: o spec exige o preço visível na
  tabela (FR-001).

## R8 — Gravação: diálogo próprio, confirmação de zero e não repetição

- **Decision**: `PriceFormDialog` (no padrão do `VariantFormDialog`: `Dialog`, `useUnsavedChanges`,
  `useConfirmDiscard`, `submittingRef`, foco no campo com erro). Zero exige uma etapa de
  confirmação dentro do próprio diálogo (texto "A variante ficará com preço R$ 0,00." e botões
  "Confirmar preço zero"/"Voltar"), sem diálogo aninhado. `setVariantPrice` nunca repete o envio;
  `not_found` fecha o diálogo e recarrega a lista (FR-014); `network`/`unexpected` mostram aviso de
  resultado incerto.
- **Rationale**: Clarifications (diálogo próprio; zero com confirmação); Princípio V; padrões já
  validados na etapa 5. Não há `Idempotency-Key` no contrato do `PUT` de preço.
- **Alternatives**: `window.confirm` — rejeitado: inacessível e fora do padrão visual.

## R9 — Status não documentados (`429` etc.)

- **Decision**: `StatusMap` do preço: `401`, `403`, `503` (comuns), `404 → not_found`,
  `422 → validation` (só no `PUT`); qualquer outro → `unexpected`. Ver `decisoes-autonomas.md` D1.

## R10 — Formatação da exibição

- **Decision**: `formatBrl("1234567.5")` → `"R$ 1.234.567,50"`: prefixo `R$` + espaço comum, milhar
  com ponto, vírgula decimal e fração completada com zeros à direita até duas casas (sem
  arredondar: a entrada já tem no máximo duas). `toPriceInputValue("129.90")` → `"129,90"` (sem
  milhar, sem prefixo).
- **Rationale**: FR-001/FR-006/FR-016; espaço comum (não NBSP) mantém testes por texto previsíveis.

## R11 — Arquivo de exclusões da raiz

- **Decision**: `.gitignore` na raiz já criado nesta branch (dependências, caches `.vite`/
  `.vitest-cache`, saídas de build, `.env*` com exceção de `.env.example`, logs, editor/SO,
  `.claude/settings.local.json`). A tarefa verifica: `git status --short` sem `node_modules/` e
  `git ls-files -ci --exclude-standard` vazio.

## R12 — Next.js

- **Decision**: nenhuma rota, layout ou configuração Next muda; só Client Components já existentes
  (`ProductVariantsSection`, `VariantTable`) e novos componentes de cliente. Ainda assim, o agente
  consulta `frontend/node_modules/next/dist/docs/` se precisar tocar em algo específico do Next.
