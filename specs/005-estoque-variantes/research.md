# Research: Estoque — saldo, histórico e movimentos de cada variante

## R1 — Endpoints e permissões

- **Decision**: usar somente `GET /api/v1/admin/inventory/variants/{variant_id}/stock`,
  `GET /api/v1/admin/inventory/variants/{variant_id}/movements?limit&offset` e
  `POST /api/v1/admin/inventory/variants/{variant_id}/movements` (contrato de estoque v1.3.0, tipos
  já gerados em `src/api/generated/inventory.ts`). Leitura orientada por `inventory.stock.read`;
  registro por `inventory.stock.adjust`; custo unitário também por `inventory.costs.read`.
- **Rationale**: Princípio II; ADR-003, ADR-006 e ADR-018. O servidor continua a autoridade.
- **Alternatives considered**: limiares e consultas de estoque baixo (fora da etapa 7);
  valorização (etapa 12).

## R2 — Chave de idempotência por intenção

- **Decision**: o diálogo guarda `MovementIntent = { key, request }`. Ao salvar, `nextIntent`
  reutiliza `key` se o `MovementRequest` normalizado for igual ao da intenção anterior; caso
  contrário, gera uma chave nova (`crypto.randomUUID`, injetável pelas dependências do store para
  testes). A intenção é descartada quando o diálogo fecha ou após sucesso. Nenhum envio é
  repetido automaticamente.
- **Rationale**: Princípio V ("gerar a chave uma vez por intenção; nova tentativa reutiliza a
  mesma chave e os mesmos dados"); ADR-006 (mesma chave e dados → resultado original; dados
  diferentes → conflito). Comparar o pedido normalizado (não o texto digitado) evita chave nova
  para "10" vs " 10 ".
- **Alternatives considered**: chave por abertura do diálogo (reutilizaria a chave com dados
  diferentes → `409`); chave por clique (duplicaria o movimento após resultado incerto).

## R3 — Custo unitário (até 6 casas)

- **Decision**: extrair o analisador do formato brasileiro de `pricing/domain/money.ts` para
  `shared/domain/decimalInput.ts`, parametrizado por `maxFractionDigits` e por
  `dotThreeDigits: 'thousands' | 'ambiguous'`. Preço usa `2`/`'thousands'` (comportamento atual).
  Custo usa `6`/`'ambiguous'`: um único ponto seguido de exatamente três dígitos ("1.234",
  "0.125") é recusado com a mensagem "Use vírgula para separar as casas decimais.", porque com
  seis casas o ponto pode ser decimal ou milhar. Vírgula decimal, milhar com ponto junto de
  vírgula ("1.234,5"), ponto com 1, 2, 4, 5 ou 6 casas e prefixo "R$" são aceitos. Parte inteira
  até 12 dígitos. Saída no padrão `^\d+(\.\d{1,6})?$`, sem completar nem arredondar.
- **Rationale**: Princípio V; evita interpretar "0.125" como 125 (erro de mil vezes no custo).
- **Alternatives considered**: tratar "1.234" sempre como milhar (perigoso para custos
  fracionários); sempre como decimal (incoerente com o campo de preço).

## R4 — Localizar a variante na página de estoque

- **Decision**: o contrato de catálogo não tem `GET` individual de variante. A página carrega o
  produto (`GET /products/{id}`, já usado) e localiza a variante pela lista paginada existente
  (`GET /products/{id}/variants`, `limit=100`), página por página, até encontrá-la, receber página
  incompleta ou atingir o deslocamento máximo (10.000). Não encontrada → "Esta variante não está
  disponível.". O saldo e o histórico só são consultados depois de a variante ser localizada.
- **Rationale**: Princípio II (não presumir endpoint); mostra SKU, opções e estado (ativa ou
  arquivada decide a ação de registrar); a maioria dos produtos cabe numa página.
- **Alternatives considered**: passar SKU pela URL (dado não confiável e sem o estado); consultar
  o estoque sem confirmar a variante (mostraria uma página sem identificação).

## R5 — Atualização após o registro

- **Decision**: no sucesso (`201` ou `200`), o slice grava o saldo da variante com o
  `balance_after` devolvido (sem nova consulta de saldo) e a tela recarrega a primeira página do
  histórico; o diálogo fecha e "Movimento registrado." é anunciado.
- **Rationale**: aceite da etapa ("saldo/histórico são atualizados após confirmação"); o
  `balance_after` é o saldo autoritativo na mesma transação (ADR-006).
- **Alternatives considered**: inserir o movimento localmente no topo do histórico (pode divergir
  da ordem do servidor se houve movimentos concorrentes).

## R6 — Datas e fuso

- **Decision**: `occurred_at` (UTC) é formatado com `Intl.DateTimeFormat('pt-BR', { timeZone:
  'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })` em `stockFormat.ts`; o fuso fica
  numa constante única (`STORE_TIME_ZONE`). Data inválida torna a resposta `unexpected`.
- **Rationale**: Restrições técnicas ("a API usa UTC; a conversão para o fuso da loja ocorre
  apenas na apresentação"); o contrato de identidade não expõe fuso da loja.
- **Alternatives considered**: fuso do navegador (varia por usuário, não é o da loja).

## R7 — Erros e `409` genérico

- **Decision**: `StatusMap` de consulta `{401, 403, 404, 503}` (+ `422` na lista de movimentos);
  do `POST`, `{401, 403, 404, 409: conflict, 422: validation, 503}`. O backend devolve `409` com
  código genérico de conflito para saldo insuficiente, estouro e chave reutilizada com outros
  dados; o painel exibe uma única mensagem de conflito (D1). Qualquer outro status (inclusive
  `429`) → `unexpected` (resultado incerto). `TypeError` do fetch → `network`.
- **Rationale**: Princípio II; mesma decisão da etapa 6 (D1 da spec 004) para status não
  documentados.
- **Alternatives considered**: distinguir pelo texto da mensagem do servidor (frágil e proibido
  pela FR-021).

## R8 — Paginação do histórico

- **Decision**: 25 movimentos por página (`limit=25`), estado local da página atual na tela;
  "Mais recentes"/"Mais antigos" (anterior/próxima). `hasNext = items.length === 25`; página
  seguinte vazia mostra "Não há movimentos mais antigos." e oferece voltar. O botão de avançar
  some quando o próximo deslocamento passaria de 10.000.
- **Rationale**: o contrato não devolve total; mesmo padrão inferido da lista de variantes.
- **Alternatives considered**: "Carregar mais" acumulando itens (cresce sem limite na memória e
  complica o descarte por página).

## R9 — Consultas de saldo na tabela de variantes

- **Decision**: com `inventory.stock.read`, depois que a página de variantes estiver pronta, um
  `loadVariantStock` por variante em paralelo (como os preços); `loadVariantPage.pending`,
  `tenantContextReset` e `sessionEnded` limpam os saldos. Sem a permissão, nenhuma consulta e
  nenhuma coluna.
- **Rationale**: FR-001 a FR-003, FR-018; padrão validado na etapa 6.
- **Alternatives considered**: consultar o estoque baixo em lote (outra rota, fora do escopo, sem
  saldo de todas as variantes).
