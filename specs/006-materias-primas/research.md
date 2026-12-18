# Research: Matérias-primas (etapa 8)

Decisões técnicas tomadas para o plano. Cada item traz decisão, justificativa e alternativas.

## R1 — Tipos gerados e verificação na CI

- **Decisão**: acrescentar `openapi-typescript ../docs/openapi-admin-materials.yaml -o
  src/api/generated/materials.ts` ao script `api:generate` de `frontend/package.json`; incluir
  `src/api/generated/materials.ts` no `git ls-files --error-unmatch` de
  `.github/workflows/frontend.yml` e do bloco de validação de `frontend/AGENTS.md`. O contrato não
  muda.
- **Justificativa**: Princípio II (cliente tipado gerado, versionado junto) e FR-024; a etapa 5.1
  deixou a geração dos contratos industriais "para a etapa que os usar".
- **Alternativas**: tipar à mão as respostas (proibido pelo Princípio II); gerar todos os contratos
  industriais agora (antecipa etapas, Princípio VII).

## R2 — Reaproveitamento das peças genéricas do catálogo

- **Decisão**: o domínio `materials` reutiliza, como o `inventory` já faz, as peças genéricas que
  vivem em `catalog`: `Result`/`PageRequest` (`catalog/application/ports.ts`), `CatalogError` e
  `isUncertain` (`catalog/domain/category.ts`), `catalogThunkCreator`/`settle`/`DISCARDED`
  (`catalog/application/catalogThunk.ts`), `attempt`/`errorFrom`/`failure`/`isRecord`/
  `COMMON_ERRORS`/`noContent` (`catalog/infrastructure/catalogHttp.ts`), `parsePageParam`/
  `pageOffset`/`hasNextPage`/`isBeyondOffsetLimit` (`catalog/domain/listPagination.ts`),
  `ListPagination` e os estilos de tabela (`catalog/ui/catalogStyles.ts`) e
  `commonMutationMessage`/`queryMessage`/`general` (`catalog/ui/productMessages.ts`).
- **Justificativa**: Princípio VII (menor mudança, sem refatoração ampla) e precedente da etapa 7;
  as peças já são genéricas e testadas.
- **Alternativas**: mover as peças para `shared/` (refatoração de dezenas de importações fora do
  escopo); copiar para `materials` (duplicação).

## R3 — Rótulos das unidades

- **Decisão**: o painel exibe rótulos próprios em português por código — `unit` "Unidade (un)",
  `g` "Grama (g)", `kg` "Quilograma (kg)", `cm` "Centímetro (cm)", `m` "Metro (m)", `ml`
  "Mililitro (ml)", `l` "Litro (l)"; símbolo curto (`un`, `g`, `kg`, `cm`, `m`, `ml`, `l`) nas
  frases de fator e na tabela. `GET /admin/materials/units` fornece a lista de códigos suportados e
  a dimensão de cada um (usados para agrupar a unidade-base e filtrar as conversões compatíveis);
  o `name` devolvido não é exibido.
- **Justificativa**: FR-016 (textos próprios em português); o idioma do `name` do servidor não é
  documentado; a dimensão continua vindo da API (Princípio I).
- **Alternativas**: exibir `name` do servidor (idioma incerto); fixar dimensões no cliente (duplica
  regra do backend).

## R4 — Exibição exata do fator

- **Decisão**: `formatDecimalText(text)` em `materials/domain/conversion.ts` converte o texto
  `^[0-9]+(\.[0-9]+)?$` para o formato brasileiro só por manipulação de texto: separa parte inteira
  e fração, agrupa a parte inteira em milhares com ".", usa "," antes da fração, remove zeros à
  direita da fração (e a vírgula se a fração zerar) e nunca usa `Number`, `parseFloat`,
  `toFixed` ou `Intl.NumberFormat`. Frase: `1 {unidade} = {fator} {unidade-base}` (ex.: "1 kg =
  1.000 g", "1 cm = 0,01 m", "1 m = 1 m" para a base). Fator fora do padrão torna a resposta
  inválida (FR-021).
- **Justificativa**: Princípio V e SC-003; o `NUMERIC` do servidor pode trazer zeros à direita
  ("0.010000") que não mudam o valor.
- **Alternativas**: `Intl.NumberFormat` (passa por `number`, perde precisão acima de 15 dígitos).

## R5 — Analisador de quantidade de material (clarify)

- **Decisão**: `parseMaterialQuantityInput(text, { sign: 'positive' | 'signed' })` em
  `materials/domain/materialQuantity.ts`, sobre `parseDecimalInput` com `maxFractionDigits: 6` e
  `dotThreeDigits: 'ambiguous'` (a mesma regra do custo unitário da etapa 7, D2/D8: "1.234" e
  "0.125" são recusados pedindo vírgula). Em `signed`, aceita prefixo "+", "-" ou "−" e devolve
  "-" no texto quando negativo; em `positive`, sinal negativo é `negative`. Zero (com ou sem
  fração) é recusado como `zero` nos dois modos. Erros: `required`, `invalid`, `negative`, `zero`,
  `too_many_decimals`, `too_large`, `ambiguous_dot`. Resultado sempre casa com
  `^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$`. Não é usado em tela nesta etapa.
- **Justificativa**: clarify 2 (antecipar o analisador) e FR-026; o modo `signed` atende o ajuste
  da etapa 9 sem nova regra; o "0" do contrato é recusado porque entrada/saída exigem positivo e
  ajuste exige diferença não nula (ADR-007).
- **Alternativas**: aceitar ponto como milhar (risco de erro de mil vezes em quantidade); criar
  analisador próprio (duplicaria o formato brasileiro).

## R6 — Índice de categorias para o formulário de material

- **Decisão**: `loadMaterialCategoryIndex` percorre páginas de 100 (máximo do contrato) até uma
  página incompleta ou até 10 páginas (teto de 1.000, `truncated` quando a última veio completa),
  como `loadCategoryIndex` da etapa 4.
- **Justificativa**: o contrato não tem consulta "todas"; mantém a regra já aceita da etapa 4.
- **Alternativas**: campo de busca remota (contrato não tem filtro por nome).

## R7 — Estado e slices

- **Decisão**: dois slices do domínio, registrados em `combineSlices`: `materialCategories` (página
  da lista e índice) e `materials` (unidades, página da lista com filtro, material aberto com
  conversões, `listRequired` após a troca de loja). Ambos voltam ao estado inicial em
  `tenantContextReset` e `sessionEnded`; `listRequired` vira `true` quando a troca for `switch`,
  para a página do material voltar a `/materiais`. Respostas cujo `requestId` não é o último ou
  marcadas `discarded` são ignoradas.
- **Justificativa**: ADR-013, FR-019; mesmo desenho de `categories`/`products` e da saída da página
  de estoque (`useLeaveAfterTenantSwitch`, que fica fora da verificação de permissão).
- **Alternativas**: um único slice (mistura agregados com ciclos de vida diferentes); estado só
  local (perde a limpeza centralizada na troca de loja).

## R8 — Respostas das mutações

- **Decisão**: criar/renomear categoria devolvem a `Category` (`201`/`200`); criar, editar e mudar
  estado de material devolvem `MaterialDetails` (`201`/`200`), que substituem o material aberto;
  habilitar conversão devolve `Conversion` (`201`), anexada às conversões do material aberto (nova
  consulta do material só após `409`/`422`, contracts/ui-materials.md); excluir categoria e remover conversão devolvem
  `204`. Status não listado na operação → `unexpected` (resultado incerto em mutação).
  Mapeamento por operação: categorias `POST` 409/422; `PUT` 404/409/422; `DELETE` 404/409;
  materiais `POST` 404/422; `PUT` 404/422; `status` 404; conversões `POST` 404/409/422; `DELETE`
  404/409; consultas `GET` 403/404/422 conforme o contrato.
- **Justificativa**: Princípio II (só status documentados); FR-017.
- **Alternativas**: recarregar tudo após cada mutação (mais consultas sem ganho).

## R9 — Endereços

- **Decisão**: `/materiais` (lista; `?pagina=N&estado=ativo|inativo`), `/materiais/categorias`
  (`?pagina=N`), `/materiais/[materialId]`. Item de navegação "Materiais"
  (`requiredPermission: 'materials.read'`) em `ADMIN_AREAS`; `isAreaActive` já marca as sub-rotas.
  Cada página é um Server Component fino com `<Suspense>` em volta de uma tela Client Component,
  como as rotas existentes; consultar `node_modules/next/dist/docs/` antes de escrever as rotas.
- **Justificativa**: clarify 1; padrão das etapas 4 e 5.

## R10 — Confirmações e textos de consequência

- **Decisão**: inativar e reativar usam diálogo de confirmação; o de inativar diz "O material
  continua consultável, mas não aceitará novos movimentos de estoque nem será aceito em novas
  fichas técnicas."; excluir categoria e remover conversão também confirmam. Mensagens de conflito:
  categoria "Já existe uma categoria de material com esse nome." (campo nome); excluir categoria
  "Só é possível excluir categorias sem materiais."; remover conversão "Esta unidade não pode ser
  removida: ela é a unidade-base ou já foi usada em movimentos de estoque ou em fichas técnicas.";
  habilitar conversão `409` "Esta unidade já está habilitada para o material." e `422` "Esta
  unidade não é compatível com a unidade-base do material.".
- **Justificativa**: FR-004, FR-011, FR-015; o contrato não distingue os motivos do `409` de
  remoção.
