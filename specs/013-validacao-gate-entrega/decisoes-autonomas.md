# Decisões autônomas — Validação do gate de entrega

Decisões tomadas sem consulta ao usuário depois do clarify, com fase, contexto, opções, escolha e justificativa.

## DA-001 — Pré-requisitos implícitos da jornada de Fabricação (plan)

- **Contexto**: o gate lista "cadastrar centro de trabalho com taxa" e "apontar consumo e mão de
  obra", mas o apontamento de mão de obra exige um colaborador (que exige uma função), e fixar o
  custo padrão exige estimativa completa, o que inclui taxa de overhead vigente (ADR-022,
  `overhead_rate_missing` → `409 incomplete_estimate`).
- **Opções**: (a) incluir função, colaborador e taxa de overhead na jornada, pela interface; (b)
  criá-los pela API; (c) omitir a mão de obra.
- **Escolha**: (a), passos F4 e F5 do roteiro.
- **Justificativa**: mantém FR-002 (jornada completa) e FR-003 (dados de negócio pela interface);
  são telas já entregues nas etapas 10 e 12.

## DA-002 — Segunda loja e perfil de duas lojas (plan)

- **Contexto**: o backend só cria tenant pelo `bootstrap-owner`, que exige base vazia; a repetição
  "duas lojas" precisa de uma segunda loja na base nova.
- **Opções**: (a) inserir a Loja Beta e a membership de P por SQL, só na base dedicada, como na
  etapa 3; (b) segunda base com outro bootstrap (usuário diferente, não testa troca); (c) pular a
  repetição.
- **Escolha**: (a), com P como `catalog_manager` na Beta.
- **Justificativa**: precedente documentado no plano (etapa 3); verifica isolamento e mudança de
  permissões na troca; não afeta base compartilhada.

## DA-003 — Casos-limite de sessão e de mutação ambígua não provocados (analyze, rodada 1)

- **Contexto**: a spec listava renovação de sessão, expiração/revogação e mutação ambígua como
  casos-limite, sem tarefa que os exercitasse.
- **Opções**: (a) provocá-los no roteiro (forçar expiração, derrubar a rede após enviar); (b) não
  provocá-los, porque foram validados nas etapas 3.1, 7, 9 e 13 e têm testes automatizados, e
  apenas registrar se ocorrerem, conferindo `Idempotency-Key` e ausência de repetição automática.
- **Escolha**: (b).
- **Justificativa**: a etapa 15 valida as jornadas do gate, não repete as validações de cada etapa;
  manter o escopo mínimo (Princípio VII) sem perder a verificação de idempotência (T023).

## DA-004 — Loja criada por SQL não conta como dado de negócio (analyze, rodada 2)

- **Contexto**: SC-001 exige nenhum dado de negócio fora da interface; a Loja Beta é inserida por
  SQL (DA-002).
- **Escolha**: FR-003 passou a listar "lojas" entre os itens de preparação de ambiente.
- **Justificativa**: o painel não cria lojas (superfície Platform Admin, fora do escopo); a loja é
  pré-condição do teste de troca, não dado das jornadas.

## DA-005 — Gravidade do PB-001 (implement)

- **Contexto**: em contas com mais de uma loja, a primeira abertura de um produto volta para a
  lista; apareceu logo depois de criar o produto da jornada de Venda.
- **Opções**: (a) não bloqueante, pendência Parte 2; (b) bloqueante, corrigir agora.
- **Escolha**: (a).
- **Justificativa**: FR-010 só torna bloqueante o que impede concluir a jornada ou viola segurança,
  isolamento, permissão ou integridade; um segundo clique abre a página e nada é gravado errado.
  Fica recomendada como primeira correção antes da Parte 2.

## DA-006 — Pré-requisito e valores da jornada de Fabricação (implement)

- **Contexto**: criar material exige uma categoria de material; as unidades são um catálogo fixo
  (não há "rolo"); o custo da entrada vale por unidade escolhida.
- **Escolha**: criar a categoria "Tecidos S15" pela interface; conversão cm → m; entrada de
  10000,5 cm a R$ 12,345678 por cm; consumo de 6,3 m e 1,25 h de mão de obra (acima do padrão,
  para haver variação).
- **Justificativa**: mantém FR-003 (tudo pela interface) e exercita as seis casas decimais; o
  roteiro declara os valores como exemplos.

## DA-007 — Forma de execução dos roteiros V e F (implement)

- **Contexto**: T012 e T015 pedem `jornada-venda.mjs` e `jornada-fabricacao.mjs`; as jornadas criam
  dados únicos e um erro de seletor no meio exigiria recriar a base.
- **Opções**: (a) executar V e F passo a passo numa sessão persistente de navegador
  (`VAL_DIR/pw/driver.mjs` + `lib.mjs`), gravando os mesmos `resultado-*.json`; (b) scripts
  monolíticos.
- **Escolha**: (a); Q, R e T ficaram em scripts próprios (`repeticao-*.mjs`).
- **Justificativa**: mesma interface, mesmas asserções e conferências com a API, sem repetir
  cadastros. Consequência: V e F não têm um arquivo único reexecutável.

## DA-008 — Transições sem `Idempotency-Key` (implement)

- **Contexto**: planejar, liberar, iniciar, concluir operação e encerrar a ordem são enviados sem a
  chave.
- **Escolha**: não registrar como problema.
- **Justificativa**: o contrato de produção do backend só declara `Idempotency-Key` na criação da
  ordem, nos apontamentos, entregas e estornos; todas essas requisições levaram a chave.

> **Atualização de DA-005 (23/12/2026):** depois do relatório, o lojista pediu a correção do
> PB-001, que foi feita com TDD. A classificação continua não bloqueante; só a decisão mudou, de
> "pendência Parte 2" para "corrigido".

> **Atualização (23/12/2026):** o lojista pediu também a correção de PB-002 a PB-004, feita com
> TDD. Para o PB-004, a mensagem de `operations_not_completed` passou a poder ser trocada por
> escrita (`OUTPUT_CONFLICT_TEXTS` no diálogo de entrega), sem alterar o texto usado por
> "Concluir ordem".
