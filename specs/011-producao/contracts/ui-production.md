# Contrato de UI: Produção

Textos em português; testes localizam por papel e rótulo. Toda tela trata carregamento, falha
("Tentar de novo"), vazio, sem permissão (`AccessDenied`) e `404` ("Ordem não encontrada"),
funciona em 320 px (tabelas com a classe compartilhada e `data-label`) e não mostra ids.

## Menu e produto

- Área **"Produção"** (`/producao`) com `production.read`.
- Tabela de variantes do produto: coluna **"Produção"** com link **"Produção de {SKU}"** →
  `/produtos/{p}/variantes/{v}/producao`, só com `production.read`.

## `/producao` — Ordens de produção

- Título "Ordens de produção"; filtros "Estado" (todos + oito estados) e "Prazo de"/"Prazo até";
  prazo invertido → "A data inicial deve ser anterior à final", sem consulta.
- Tabela: Número (link "Ordem {n}" → `/producao/{id}`), Estado, Quantidade, Prazo ("Sem prazo"),
  Ficha ("Versão {n}"), Criada em. Sem SKU. Vazio: "Nenhuma ordem encontrada." Paginação
  "Anterior"/"Próxima".
- Texto de ajuda: "Para criar uma ordem, abra a variante pela página do produto."

## `/produtos/{p}/variantes/{v}/producao` — Ordens da variante

- Título "Produção de {SKU}", link de volta ao produto. Mesma tabela (filtrada pela variante),
  links levando `?produto={p}&variante={v}`.
- Botão **"Nova ordem"** (só `production.manage`) abre diálogo: "Quantidade", "Prazo"
  (opcional), "Observação" (opcional). Sucesso → página da ordem. Variante arquivada: botão
  oculto com aviso "Variante arquivada não recebe novas ordens."

## `/producao/{id}` — Resumo da ordem

- Cabeçalho "Ordem {n}" + estado; navegação: "Resumo", "Apontamentos", "Materiais", "Entregas"
  (`aria-current` na atual; preserva `?produto&variante`). Variante: "{SKU}" ou "Variante sem
  identificação" + dica. Dados: quantidade, prazo, observação, ficha "Versão {n}", peças boas,
  refugo, instantes de criação/planejamento/liberação/início/conclusão/encerramento, motivo de
  cancelamento/conclusão, nota de encerramento, pausas (início, motivo, retomada).
- Ações por estado (só `production.manage`): Rascunho → "Editar", "Atualizar ficha",
  "Planejar", "Cancelar ordem"; Planejada → "Liberar", "Cancelar ordem"; Liberada → "Iniciar
  produção", "Cancelar ordem"; Em produção → "Pausar"; Pausada → "Retomar"; Concluída →
  "Encerrar"; demais → nenhuma. "Concluir ordem" fica em Entregas.
- Seção **"Disponibilidade de materiais"** (planejada ou posterior, exceto cancelada): tabela
  Material, Necessidade, Disponível, Falta (destacada quando > 0); "Pode ser liberada" /
  "Falta material para liberar".
- Seção **"Materiais"** (snapshot): Posição, Material, Tipo, Por unidade, Perda planejada (%),
  Necessidade; vazio em rascunho: "Os materiais aparecem após o planejamento."
- Seção **"Reservas"**: Material, Reservado, Consumido, Situação.
- Seção **"Operações"**: Sequência, Operação, Centro, Máquina ("Sem máquina"), Preparação,
  Por unidade, Total planejado (minutos), Estado, Ações ("Iniciar", "Pausar", "Retomar",
  "Concluir" conforme o estado, só com ordem em produção).
- Diálogos: editar (com `revision`), cancelar (motivo), pausar (motivo), confirmar liberar.

## `/producao/{id}/apontamentos`

- Cinco seções: "Consumo de material", "Perda de material", "Mão de obra", "Máquina", "Refugo".
  Cada uma: botão "Registrar …" (ordem em produção + `production.manage`), tabela paginada
  (mais antigos primeiro) e ação "Estornar" por linha não estornada.
- Consumo: Material, Quantidade (unidade informada), Na unidade-base, Da reserva, Acima do
  planejado, Motivo, Retrabalho, Situação ("Estornado em {data}: {motivo}").
- Mão de obra: Operação, Colaborador (nome ou "Colaborador oculto"), Horas, Data, Retrabalho,
  Taxa ("Sem taxa vigente" quando `hasRate=false`). Sem `resources.employees.read`: sem
  formulário e aviso "Sem permissão para ver colaboradores".
- Formulários: unidade (base + conversões), materiais da ficha primeiro, máquinas do centro da
  operação, data de trabalho com padrão hoje.
- `reason_required` destaca "Motivo" com "Informe o motivo do consumo acima do planejado.";
  `insufficient_availability` → "Material insuficiente: …".

## `/producao/{id}/materiais` — Uso de materiais

- Tabela: Material, Na ficha (Sim/Não), Unidade, Necessidade, Reservado, Consumido da reserva,
  Reserva restante, Acima do planejado, Perda. Vazio: "Nenhum material planejado ou apontado."

## `/producao/{id}/entregas`

- Resumo "Peças boas {g} de {q}"; "Registrar entrega" (quantidade); tabela: Data, Quantidade,
  Situação, "Estornar"; total pela resposta.
- "Concluir ordem" (em produção): confirma; motivo obrigatório se peças boas < planejada.
- "Encerrar ordem" (concluída): nota opcional; confirmação "As reservas restantes serão
  liberadas."
- Link "Ver estoque da variante" quando produto e variante são conhecidos.

## Mensagens de erro (por código)

| Código | Mensagem |
| --- | --- |
| `invalid_transition` | A ordem mudou de estado. Os dados foram atualizados. |
| `stale_revision` | A ordem foi alterada por outra pessoa. Revise e tente de novo. |
| `archived_variant` | A variante está arquivada. |
| `no_current_specification` | A variante não tem ficha técnica aprovada. |
| `specification_not_current` | A ficha da ordem não é mais a vigente. Atualize a ficha antes de planejar. |
| `inactive_reference` | Há material, centro ou máquina inativo. |
| `no_standard_cost` | A variante não tem custo padrão vigente. Fixe o custo padrão antes de liberar. |
| `insufficient_availability` | Material insuficiente. Confira a disponibilidade. |
| `not_planned` | A disponibilidade só existe para ordens planejadas. |
| `order_not_in_progress` | A ordem não está em produção. |
| `operation_not_started` | Inicie a operação antes de apontar tempo. |
| `reason_required` | Informe o motivo do consumo acima do planejado. |
| `already_reversed` | Este registro já foi estornado. |
| `machine_not_in_work_center` | A máquina não pertence ao centro da operação. |
| `output_exceeds_planned` | A entrega ultrapassa a quantidade planejada. |
| `operations_not_completed` | Conclua todas as operações antes de concluir a ordem. |
| `insufficient_stock` | Saldo da variante insuficiente para estornar a entrega. |
| `idempotency_key_reused` | Este envio já foi usado com outros dados. Revise e envie de novo. |
| rede (escrita) | Não foi possível confirmar o resultado. Recarregue a ordem ou tente de novo. |
