# Decisões autônomas — Etapa 13 (Produção)

Decisões tomadas sem consulta ao usuário depois do clarify, com fase, contexto, opções, escolha e justificativa.

## D1 — Plan: rotas da ordem fora da variante, com contexto por parâmetros
- **Fase**: plan (research R3/R4)
- **Contexto**: o clarify decidiu criar pela variante e usar página + subpáginas, mas a lista geral não conhece o produto.
- **Opções**: rota da ordem aninhada à variante; rota `/producao/{id}` com `?produto&variante`; ambas.
- **Escolha**: `/producao/{id}` (+ `apontamentos`, `materiais`, `entregas`) com `?produto&variante` quando aberta pela variante; sem eles, "Variante sem identificação".
- **Justificativa**: uma só rota serve às duas listas sem varrer o catálogo nem presumir endpoint (Princípio II).

## D2 — Plan: horas e quantidades de material com até seis casas
- **Fase**: plan (R7)
- **Contexto**: o contrato não limita casas de `hours`.
- **Opções**: 2 casas; 6 casas; sem limite.
- **Escolha**: 6 casas, como as quantidades de material; o backend decide com `422`.
- **Justificativa**: padrão existente (ADR-007) e conservador quanto à precisão; nunca arredonda.

## D3 — Plan: transições sem chave com "Tentar de novo" após resultado incerto
- **Fase**: plan (R5)
- **Contexto**: o clarify manda seguir o contrato (transições sem `Idempotency-Key`).
- **Opções**: só "Recarregar ordem"; "Recarregar" e "Tentar de novo".
- **Escolha**: ambas, sempre por ação consciente do usuário; nunca repetição automática.
- **Justificativa**: o backend devolve a ordem quando já está no estado de destino e o `PUT` confere `revision` (ADR-023), então a nova tentativa é segura.

## D4 — Plan: índice de colaboradores só em estado local
- **Fase**: plan (R11)
- **Contexto**: o apontamento de mão de obra exige `employee_id`; colaboradores são dados pessoais.
- **Opções**: guardar no store; estado local da página.
- **Escolha**: estado local, consultado só com `resources.employees.read`; sem a permissão, nada de formulário de mão de obra e "Colaborador oculto" na lista.
- **Justificativa**: Princípio IV (mínimo necessário) e AGENTS.md (estado não compartilhado fica no componente).

## D5 — Plan: dois slices (`productionOrders`, `productionRecords`)
- **Fase**: plan (R9)
- **Escolha**: dois slices limpos na troca de loja e no fim da sessão; formulários e intenções em estado local.
- **Justificativa**: o resumo e as subpáginas compartilham a ordem; um slice único ficaria grande demais (precedente: `variantCosts`/`overheadRates`).

## D6 — Analyze rodada 1: variante arquivada esconde "Nova ordem"
- **Fase**: analyze
- **Contexto**: o spec (recusa ao criar) e o contrato de UI (botão oculto) divergiam.
- **Escolha**: botão oculto com aviso quando o contexto já sabe que a variante está arquivada; o `409 archived_variant` continua tratado no envio.
- **Justificativa**: menos tentativas fadadas a falhar, sem abrir mão do backend como autoridade.

## D7 — Analyze rodada 1: roteiro com o backend local obrigatório para o aceite
- **Fase**: analyze
- **Escolha**: T082 é obrigatório; backend indisponível = bloqueio externo, e a etapa não é aceita.
- **Justificativa**: Princípio VI (integração faz parte do aceite: entrada de acabado no estoque).

## D8 — Implement: `429` mapeado como indisponível com `rateLimited`
- **Fase**: implement
- **Contexto**: o contrato não documenta `429` para produção e `CatalogErrorKind` não tem `rate_limited`.
- **Opções**: novo tipo de erro; reaproveitar `unavailable` com marca.
- **Escolha**: `{ kind: 'unavailable', rateLimited: true, retryAfter }`; mensagem "Muitas requisições. Aguarde N segundos…".
- **Justificativa**: não altera o tipo compartilhado nem o contrato; a mensagem fica correta.

## D9 — Implement: "Concluir/Encerrar" ficam em `recordThunks.ts`, com prefixo `production/orders/write/`
- **Fase**: implement
- **Escolha**: `completeOrder`/`closeOrder` usam o mesmo prefixo das transições (marca `writing` por ordem e recarga da ordem), mas moram junto das entregas.
- **Justificativa**: o slice marca `writing` por prefixo; assim o botão fica desabilitado também em outras abas da ordem.

## D10 — Implement: saída pela troca de loja por `tenantContextVersion`
- **Fase**: implement
- **Contexto**: as páginas da ordem não podem consultar um id da loja anterior.
- **Escolha**: `useLeftAfterTenantSwitch` compara a versão do contexto de tenant da abertura da página com a atual e leva a `/producao` (ou `/produtos`).
- **Justificativa**: não depende de flag no store; basta o selector existente. A página remontada pelo `SessionGate` na nova loja é aceita (o `404` não revela dados).

## D11 — Implement: "Concluir ordem" e "Encerrar ordem" nas páginas Resumo e Entregas
- **Fase**: implement
- **Escolha**: componente único `CompletionActions` usado nas duas páginas.
- **Justificativa**: o contrato de UI as cita em Entregas e T073 pede "Encerrar" no resumo; um componente evita divergência.

## D12 — Implement: unidades do consumo/perda e máquinas por centro vêm dos índices da engenharia
- **Fase**: implement
- **Escolha**: unidades por `loadMaterialUnits` (estado local), materiais da ficha primeiro e máquinas por `selectMachineOptions` do centro da operação; colaboradores só em estado local.
- **Justificativa**: reaproveita as consultas da etapa 11, sem novas portas, e respeita permissões de leitura.

## D13 — Implement: recusa de data de trabalho anterior ao início da ordem aparece no alerta do formulário
- **Fase**: implement (converge, LOW)
- **Contexto**: o spec pede a recusa "exibida no campo"; o contrato só devolve `422` genérico (sem campo).
- **Opções**: inferir o campo pela mensagem da API; mostrar a mensagem de validação genérica no alerta do formulário.
- **Escolha**: mensagem genérica "Dados recusados pela API. Revise e tente de novo." no alerta, mantendo os dados digitados; a data futura (UTC) é validada no cliente, no campo.
- **Justificativa**: nada de mensagens cruas da API nem de inferência frágil; o dado digitado não se perde.

## Converge
- Converge rodada 1: 1 tarefa anexada (T083, textos da disponibilidade).
- Converge rodada 2: 0 tarefas anexadas (Converged) — antes de fechar T078/T081/T082.
- Converge rodada 3: 0 tarefas anexadas (Converged), com todas as tarefas `[X]` e os gates verdes.

## Analyze
- 3 rodadas: R1 6 itens (0C/2H/2M/2L), R2 2 itens (0/2/0/0), R3 0. Nenhum LOW pendente.
