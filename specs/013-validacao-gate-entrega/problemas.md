# Registro de problemas — Validação do gate de entrega (etapa 15)

Campos de cada item (ver [data-model.md](data-model.md), "Problema"):

| Campo      | Regra                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------- |
| id         | `PB-NNN`, sequencial                                                                      |
| passo      | passo do [roteiro](contracts/roteiro-jornadas.md) em que apareceu                         |
| perfil     | P, Q ou R (e loja)                                                                        |
| descrição  | o que aconteceu × o que era esperado, sem credenciais nem dados pessoais                  |
| evidência  | texto da tela, requisição/resposta (sem cabeçalhos de autorização) ou captura em `VAL_DIR` |
| gravidade  | `bloqueante` ou `não bloqueante`                                                          |
| causa      | `painel`, `backend` ou `ambiente`                                                         |
| decisão    | `corrigido`, `pendência Parte 2` ou `bloqueio externo`                                    |
| teste      | teste que falhava antes da correção (obrigatório quando `corrigido`)                      |
| reexecução | passo a partir do qual a jornada foi repetida e o resultado                               |

**Regra de bloqueante (FR-010)**: é bloqueante o problema que impede concluir uma jornada ou que
viola regra de segurança, isolamento de loja, permissão ou integridade de valores; os demais são
não bloqueantes. Somente bloqueantes do painel são corrigidos nesta etapa.

## Problemas

### PB-001 — Primeira abertura de um produto volta para a lista (usuário com mais de uma loja)

- **passo**: V4
- **perfil**: P (Loja Alfa; conta com duas lojas)
- **descrição**: após "Criar produto", o painel navega para `/produtos/{id}` e volta sozinho para
  `/produtos`; o aviso "Produto criado." não aparece. Esperado: ficar na página do produto. Um
  segundo clique no produto abre a página normalmente.
- **evidência**: URL `/produtos/{id}` seguida de `/produtos`; `POST /admin/catalog/products` → 201.
  Causa no código: a escolha da loja no login usa `tenantContextReset({ reason: 'switch' })`, que
  marca `products.listRequired`; só a página do produto, o estoque da variante e a engenharia
  limpam a marca — a lista de produtos não (as listas de materiais, máquinas e centros limpam).
- **gravidade**: não bloqueante (a jornada segue com um clique; sem efeito em dados, permissão ou
  isolamento)
- **causa**: painel
- **decisão**: corrigido em 23/12/2026, a pedido do lojista após o relatório da validação (a
  gravidade continua não bloqueante; a correção foi antecipada por decisão dele). `ProductsScreen`
  passou a descartar a marca com `productListApplied`, como as listas de materiais, máquinas e
  centros.
- **teste**: `frontend/src/catalog/ui/ProductsScreen.tenantSwitch.test.tsx` — "quem chega à lista
  descarta o sinal de volta à lista (PB-001 da etapa 15)"; falhou antes da correção
  (`listRequired` permanecia `true`) e passa depois.
- **reexecução**: suíte e gates da CI (355 arquivos, 5.560 testes); jornada de Venda repetida no
  navegador em 23/12/2026 com P (conta de duas lojas), com dados novos (`Bermudas S15R`, `Bermuda
  S15R`, `BER-S15R-M`): V1–V8 passaram. Em V4, "Criar produto" levou só a `/produtos/{id}`, a página
  ficou aberta e mostrou "Produto criado.".

### PB-002 — "Pode ser liberada" continua visível em ordem já liberada ou em produção

- **passo**: F11–F12
- **perfil**: P (Loja Alfa)
- **descrição**: a seção "Disponibilidade de materiais" continua exibindo "Pode ser liberada"
  depois que a ordem foi liberada e iniciada. Esperado: o texto só fazer sentido antes da
  liberação (ocultar ou trocar depois dela).
- **evidência**: ordem 1 "Liberada"/"Em produção" com o texto na seção; o painel repete o campo
  `releasable` da API, como define o contrato de interface da etapa 13.
- **gravidade**: não bloqueante (texto informativo; a ação "Liberar" não é oferecida)
- **causa**: painel
- **decisão**: corrigido em 23/12/2026, a pedido do lojista. A frase "Pode ser liberada" / "Falta
  material para liberar" só aparece com a ordem planejada; a tabela de disponibilidade continua.
- **teste**: `frontend/src/production/ui/OrderScreen.release.test.tsx` — "ordem liberada/em produção não
  mostra \"Pode ser liberada\" (PB-002 da etapa 15)"; falhou antes e passa depois.
- **reexecução**: suíte e gates da CI (355 arquivos, 5.564 testes); roteiro no navegador não
  repetido para este item.

### PB-003 — Coluna "Taxa" do apontamento de mão de obra mostra "—" quando há taxa vigente

- **passo**: F12
- **perfil**: P (Loja Alfa)
- **descrição**: o apontamento com taxa vigente exibe "—" na coluna "Taxa", o que lê como valor
  ausente. Esperado: um texto que diga que há taxa (o valor não vem da API).
- **evidência**: API devolve `has_rate: true`; a tela exibe "—" (o texto "Sem taxa vigente" só
  aparece quando `has_rate` é falso).
- **gravidade**: não bloqueante (nenhum valor é exibido nem convertido em zero)
- **causa**: painel
- **decisão**: corrigido em 23/12/2026, a pedido do lojista. A coluna "Taxa" mostra "Com taxa vigente"
  (a API não devolve o valor) ou "Sem taxa vigente".
- **teste**: `frontend/src/production/ui/RecordsScreen.test.tsx` — "mostra as cinco seções com os dados de
  cada tipo" (linha com taxa vigente); falhou antes e passa depois.
- **reexecução**: suíte e gates da CI (355 arquivos, 5.564 testes); roteiro no navegador não
  repetido para este item.

### PB-004 — Entrega do total com operação em andamento é recusada com mensagem sobre "concluir a ordem"

- **passo**: F13
- **perfil**: P (Loja Alfa)
- **descrição**: ao entregar as 4 peças com a operação ainda em andamento, o diálogo mostra
  "Conclua todas as operações antes de concluir a ordem.". O usuário pediu uma entrega, não a
  conclusão; a frase não diz que a entrega do total conclui a ordem nem onde concluir a operação.
  A recusa em si é correta (ADR-023).
- **evidência**: `POST …/outputs` → `409 operations_not_completed`; nenhuma entrega gravada.
- **gravidade**: não bloqueante (concluir a operação na aba "Resumo" resolve)
- **causa**: painel
- **decisão**: corrigido em 23/12/2026, a pedido do lojista. Na entrega, `operations_not_completed`
  mostra "A entrega do total conclui a ordem. Conclua antes todas as operações na aba Resumo.";
  "Concluir ordem" mantém o texto anterior.
- **teste**: `frontend/src/production/ui/productionMessages.test.ts` (texto próprio por escrita, sem mudar o
  padrão) e `frontend/src/production/ui/OutputsScreen.test.tsx` ("operations_not_completed na
  entrega…"); falharam antes e passam depois.
- **reexecução**: suíte e gates da CI (355 arquivos, 5.564 testes); roteiro no navegador não
  repetido para este item.

## Fechamento (23/12/2026)

| Item   | Gravidade      | Causa  | Decisão         |
| ------ | -------------- | ------ | --------------- |
| PB-001 | não bloqueante | painel | corrigido (a pedido do lojista) |
| PB-002 | não bloqueante | painel | corrigido (a pedido do lojista) |
| PB-003 | não bloqueante | painel | corrigido (a pedido do lojista) |
| PB-004 | não bloqueante | painel | corrigido (a pedido do lojista) |

Nenhum problema bloqueante, nem do painel nem do backend; a Fase 7 não se aplicou durante a
sessão. Depois do relatório, o lojista pediu a correção dos quatro (PB-001 a PB-004), feita com
TDD; nenhum problema da validação ficou pendente.

Observações que não são problemas novos: "Variante sem identificação" nas ordens abertas fora do
contexto do produto e nos relatórios é a lacuna já registrada no Ponto a resolver 8; "rolo", citado
como exemplo no roteiro, não existe no catálogo fixo de unidades (a conversão usada foi cm → m).
