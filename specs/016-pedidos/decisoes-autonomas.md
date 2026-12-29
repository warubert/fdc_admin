# Decisões autônomas — Etapa 21 (Pedidos)

Decisões tomadas sem consulta ao usuário depois do clarify, com fase, contexto, opções
consideradas, escolha e justificativa.

## D1 — Sem branch dedicada (Fase 2)

- **Contexto**: o Spec Kit não tem hook de branch e as regras (constituição, `frontend/AGENTS.md`)
  proíbem criar branch sem pedido explícito.
- **Opções**: criar `feat/etapa-21-pedidos`; seguir em `main` sem commit.
- **Escolha**: seguir na árvore atual (`main`), sem commit, como na etapa 20.
- **Justificativa**: a criação de branch, commit e PR fica para o usuário.

## D2 — `429` sem documentação no contrato de pedidos (Fase 4)

- **Contexto**: `openapi-admin-orders.yaml` não lista `429`; os gateways do painel tratam status não
  documentado como `unexpected`, mas a constituição (V) exige respeitar `Retry-After`.
- **Opções**: `unexpected`; novo `kind` `rate_limited` no catálogo; `unavailable` com
  `retryAfterSeconds`.
- **Escolha**: `kind: 'unavailable'` com `retryAfterSeconds` (research R7).
- **Justificativa**: cumpre a constituição sem refatorar `CatalogErrorKind` e todos os gateways.

## D3 — Número do pedido no aviso (Fase 4)

- **Contexto**: o aviso traz `resource_id` e um texto em inglês ("Order #2 was placed.") com o
  número; não há campo numérico.
- **Opções**: mostrar o texto do servidor; extrair `#(\d+)`; buscar cada pedido.
- **Escolha**: título em português pelo `event_type` e número extraído por `#(\d+)`, omitido se não
  reconhecido (research R10).
- **Justificativa**: painel em português, sem requisições extras; degrada sem erro.

## D4 — Contador e lista do sino (Fase 4)

- **Contexto**: o contrato de avisos não tem total nem filtro por tipo.
- **Opções**: uma leitura só; duas leituras (não lidos com limite 100 e últimos 20); atualização
  periódica.
- **Escolha**: duas leituras, sem atualização periódica; contador "99+" acima de 99 (research R10).
- **Justificativa**: contador correto até o limite do contrato e lista com lidos e não lidos;
  atualização periódica não foi pedida.

## D5 — Validação local dos instantes (Fase 4)

- **Contexto**: o `422` do servidor não indica o campo.
- **Escolha**: validar no diálogo instante futuro, anterior à confirmação (expedição) e anterior ao
  último evento (evento), mantendo o `422` como validação genérica (research R5).
- **Justificativa**: mensagem no campo; o servidor continua a autoridade.

## D6 — Página de 25 pedidos e filtros aplicados ao enviar (Fase 4)

- **Escolha**: 25 por página, filtros no endereço aplicados por "Filtrar" (research R3).
- **Justificativa**: padrão das listas existentes; evita respostas fora de ordem.

## D7 — Resultado do analyze (Fase 6)

- **Rodadas**: 3. Rodada 1: 10 itens (0 CRITICAL, 1 HIGH, 6 MEDIUM, 3 LOW) — citações de campos do
  data-model só em tarefas de teste; evento nº 200 incoerente entre spec e research; validação local
  dos instantes ausente do spec; troca de loja e confirmação de descarte nos diálogos sem requisito
  nem tarefa; `429` nos diálogos de expedição sem tarefa; escolha da chave ambígua em T044; releitura
  do detalhe após troca de loja. Rodada 2: 2 itens (tipo de erro do sino vago; citação em T013).
  Rodada 3: 1 MEDIUM (SC-005 sem teste da tabela de mensagens). Todos corrigidos.
- **LOW mantidos**: (a) o spec usa "consumidor" (termo dos ADRs) e a interface usa "comprador" no
  aviso da descrição — mantido por ser texto de tela mais claro ao lojista; (b) SC-001 e SC-002
  (tempos) são conferidos só no roteiro manual, sem medição automatizada; (c) `VariantStockScreen`
  passa a ler `selectCanReadOrders` do módulo `orders/` (dependência de leitura entre módulos,
  aceitável por ser só um selector de permissão).
- **Decisão**: a confirmação de descarte ao fechar diálogos com dados digitados entrou no FR-029
  por seguir o padrão existente (`StockQuantityDialog`, `ProductFormDialog`).

## D8 — Campos de data e hora com segundos (implement)

- **Contexto**: o servidor compara o instante da expedição e do evento em segundos com a
  confirmação e com o último evento; um `datetime-local` só com minutos acusaria "anterior" numa
  ação feita no mesmo minuto.
- **Opções**: minutos; segundos.
- **Escolha**: `step=1`, com o valor inicial até os segundos.
- **Justificativa**: evita recusa falsa sem afrouxar a validação.

## D9 — Estado do pedido depois das ações (implement)

- **Contexto**: confirmar e cancelar devolvem o pedido; expedir e acrescentar evento devolvem só a
  expedição, e o atendimento é do pedido. Resultado incerto e `429` precisam de tratamento.
- **Escolha**: a expedição devolvida entra pela ação `shipmentReceived` e o pedido é relido;
  `OrderError.retryUntil` guarda o fim da espera; em rede ao confirmar ou cancelar o diálogo
  fecha, o pedido é relido e a página avisa (FR-015); em rede ao expedir ou acrescentar evento o
  diálogo continua aberto, conta como alterado (fechar pede confirmação) e oferece "Tentar de
  novo" com a mesma chave.
- **Justificativa**: nada é repetido sozinho e a intenção não se perde por engano.

## D10 — Contas de validação (roteiro manual)

- **Contexto**: não havia conta `customer_manager` e nenhuma conta geria pedidos nas duas lojas.
- **Opções**: usar o proprietário na troca de loja (só é `catalog_manager` na Beta); criar a
  conta.
- **Escolha**: na base dedicada `fdc_admin_stage15`, conta nova `customer_manager` convidada na
  Loja Alfa (chave "S", acrescentada a `~/.local/share/fdc-validacao/contas.json`, fora do
  repositório) e associação de `customer_manager` na Loja Beta por SQL.
- **Justificativa**: previsto no handover; permite os passos 14 e 17 sem tocar base compartilhada.

## D11 — Massa de dados da validação (roteiro manual)

- **Escolha**: na base dedicada, pedidos criados pela API pública (a partir do nº 2), uma conta de
  consumidor, um cupom de R$ 5,00 e ajustes de estoque do produto de teste (30, depois 4 para a
  falta de saldo, depois 20).
- **Justificativa**: necessária aos passos do roteiro; os dados permanecem na base.

## D12 — Ambiente já em execução (implement)

- **Contexto**: backend (`:3000`) e `next dev` (`:5173`) já estavam rodando, iniciados por outra
  pessoa ou sessão.
- **Opções**: parar e subir de novo; reutilizar.
- **Escolha**: reutilizar sem parar; `npm ci` rodou com o `next dev` no ar, que continuou
  respondendo.
- **Justificativa**: só se encerra o que se iniciou. Se o `next dev` apresentar erro estranho,
  reiniciá-lo depois de apagar `frontend/.next/dev`.

## D13 — Testes de `429` e relógio (implement)

- **Contexto**: a contagem da espera usa `Date.now()`, e o relógio fixo dos testes de pedidos
  fazia o resultado depender da hora do dia.
- **Escolha**: os testes de `429` usam o relógio real no store.
- **Justificativa**: mesma verificação, sem depender da hora.

## D14 — Ordem de pedidos do mesmo segundo (roteiro manual)

- **Contexto**: o backend ordena por `created_at` e desempata por identificador; pedidos criados
  no mesmo segundo podem aparecer fora da ordem do número.
- **Escolha**: manter a ordem do servidor, sem reordenar no navegador.
- **Justificativa**: o backend é a autoridade e reordenar uma página quebraria a paginação.

## D15 — `429` nas leituras de avisos (converge rodada 1)

- **Contexto**: o sino permitia reler logo após um `429`.
- **Escolha**: prazo guardado no slice; "Tentar de novo" desabilitado e reabrir não relê até o fim
  da espera (T063). Marcar como lido, ação explícita do usuário, não é bloqueado.
- **Justificativa**: constituição V, com a menor mudança.
