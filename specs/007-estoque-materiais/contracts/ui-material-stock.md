# Contrato de interface: estoque do material

Textos sem dependência de React em `materialStock/ui/materialStockMessages.ts`, sem texto do
servidor. Estilos com os módulos existentes (`shared/ui/styles.ts`, `catalog/ui/catalogStyles.ts`,
`materials/ui/materialsStyles.ts`); combinação nova reutilizada → `materialStock/ui/` (só se usada
em mais de um lugar). Componentes compartilhados reutilizados: `Dialog`, `AccessDenied`,
`useUnsavedChanges`/`useConfirmDiscard`, tabelas empilhadas (`TABLE_*`, `data-label`). Testes
localizam por papel, rótulo e texto. Mesmo padrão visual e de mensagens da etapa 7
([ui-stock.md](../../005-estoque-variantes/contracts/ui-stock.md)), com as diferenças abaixo.

## 1. Ação "Estoque" na página do material (`/materiais/[materialId]`)

- Só com `inventory.stock.read`: link "Estoque" (`<a href="/materiais/{id}/estoque">`) no
  cabeçalho do material carregado, em material ativo ou inativo. Sem a permissão, o link não
  existe.

## 2. Página de estoque do material

Rota: `/materiais/[materialId]/estoque` (`app/(painel)/materiais/[materialId]/estoque/page.tsx`,
Suspense + `MaterialStockScreen`). A área "Materiais" continua marcada na navegação (sub-rota).

- Sem `materials.read` ou sem `inventory.stock.read`: `<AccessDenied />`, nenhuma consulta.
- Id inválido (não UUID, sem consulta), material `404`: título "Este material não está
  disponível." e link "Voltar aos materiais" (`/materiais`).
- Carregando o material: "Carregando…" (`role="status"`); falha do material: mensagem e "Tentar de
  novo" (mesmos textos da página do material).
- Cabeçalho: sobretítulo "Estoque", título `{nome do material}` (`<h1>`, focável), linha com
  categoria, "Unidade-base: {Rótulo}" e estado ("Ativo"/"Inativo"); link "Voltar ao material"
  (`/materiais/{id}`).
- **Saldo**: "Saldo atual" e `formatMaterialQuantity` ("12,5 m"); carregando "Carregando
  saldo…"; falha "Saldo indisponível." + "Tentar de novo".
- **Ação "Registrar movimento"** (`buttonClass` primário): só com `inventory.stock.adjust`, só em
  material ativo e só com saldo `ready`. Material inativo com a permissão: texto "Material
  inativo: reative-o para registrar movimentos."
- Região de status única (`role="status"`): "Movimento registrado." no sucesso; "Este material
  não está mais disponível." após `not_found` no registro.
- Troca de loja: volta a `/materiais` (R7), sem exibir dados da loja anterior.

## 3. Disponibilidade (`MaterialAvailabilitySection`)

- Título "Disponibilidade" (`<h2>`) e a explicação "Saldo físico menos as reservas das ordens de
  produção ativas."
- Lista de descrição (`<dl>`): "Saldo físico", "Reservado", "Disponível", cada um com
  `formatMaterialQuantity(texto, baseUnit)`.
- Disponível negativo: valor com "−" e o texto "Falta" ao lado (destaque visual com token de cor
  existente de aviso), sem `role="alert"` e sem mensagem de erro.
- Reservas: tabela "Reservas ativas" com colunas "Origem" ("Ordem de produção"; outro
  `origin_kind` → "Outra origem"), "Reservado", "Consumido", "Restante", "Criada em"
  (`formatOccurredAt`). Sem reservas: "Nenhuma reserva ativa.". `truncated`: "Há mais reservas
  ativas do que as listadas.".
- Carregando "Carregando disponibilidade…"; falha "Disponibilidade indisponível." + "Tentar de
  novo" (só recarrega a disponibilidade).

## 4. Histórico (`MaterialMovementsTable`)

- Título "Movimentos" (`<h2>`). Colunas: "Data", "Tipo", "Quantidade", "Motivo", "Observação",
  "Saldo após".
  - Quantidade: `formatMovementQuantity(inputQuantity, inputUnit)` ("+150 cm", "−2,5 m"); quando
    `inputUnit ≠ baseUnit`, segunda linha "= +1,5 m" (`quantityDelta` na base).
  - Motivo: `materialReasonLabel` — manuais como na etapa 7; `purchase_receipt` "Recebimento de
    compra"; `production_consumption` "Consumo da produção"; `production_loss` "Perda da
    produção"; `production_return` "Devolução da produção"; desconhecido "Outro motivo".
  - Saldo após: `formatMaterialQuantity(balanceAfter, baseUnit)`.
- Carregando "Carregando movimentos…"; vazio na página 1 "Nenhum movimento registrado."; vazio em
  página > 1 "Não há movimentos mais antigos."; falha "Não foi possível carregar os movimentos." +
  "Tentar de novo".
- Paginação (`nav aria-label="Páginas de movimentos"`): "Mais recentes" / "Mais antigos" /
  "Página {n}", como na etapa 7.

## 5. Diálogo `MaterialMovementDialog`

- Título "Registrar movimento"; descrição "{nome} · Saldo atual: {saldo}".
- Campos:
  1. **Tipo** — rádio "Entrada", "Saída", "Ajuste"; padrão "Entrada".
  2. **Unidade** — `<select>` com `conversionRows` do material ("Metro (m) — unidade-base",
     "Centímetro (cm) — 1 cm = 0,01 m"); padrão unidade-base. Com só a base, o select mostra a
     única opção.
  3. **Quantidade** (`type="text"`, `inputMode="decimal"`, `autoComplete="off"`). Dica: entrada/
     saída "Maior que zero, até seis casas decimais. Ex.: 1,5"; ajuste "Diferença com sinal, até
     seis casas. Ex.: -2,5 ou +3". Em ajuste válido na unidade-base: "Saldo previsto: {saldo}"
     (e "O saldo ficaria negativo." quando < 0, sem bloquear). Em outra unidade: "O saldo
     resultante é calculado pelo servidor na unidade-base."
  4. **Motivo** — `<select>` "Selecione…" + sete motivos manuais.
  5. **Observação** — como na etapa 7 (obrigatória em "Outro", contador "{n}/500").
  6. **Custo unitário (R$ por {símbolo da unidade})** — só com `inventory.costs.read` +
     `inventory.stock.adjust`, só em entrada ou ajuste positivo; opcional; dica "Opcional. Até
     seis casas decimais. Ex.: 12,345678".
- Erros de campo de quantidade:

| Erro | Texto |
| ---- | ----- |
| `required` | "Informe a quantidade." |
| `invalid` | "Use apenas números. Ex.: 1,5" |
| `negative` | "Informe um número maior que zero. Para reduzir, use Saída ou Ajuste." |
| `zero` | "A quantidade não pode ser zero." |
| `too_many_decimals` | "Use no máximo seis casas decimais." |
| `too_large` | "Quantidade acima do permitido." |
| `ambiguous_dot` | "Use vírgula para separar as casas decimais." |

  Unidade `required`/`not_allowed`: "Selecione uma unidade habilitada para o material." Motivo,
  observação e custo: mesmos textos da etapa 7.
- Mensagens gerais (`role="alert"`), diálogo aberto com os dados:

| Erro | Texto |
| ---- | ----- |
| `conflict` | "O movimento foi recusado: o saldo ficaria negativo ou a chave já foi usada com outros dados. Confira o saldo e o histórico." |
| `validation` | "O servidor recusou os dados do movimento (unidade, quantidade, material inativo ou custo). Revise os campos." |
| `forbidden` | "Você não tem permissão para esta ação." |
| `unauthorized` (sessão ativa) | "Não foi possível confirmar sua sessão. Envie novamente." |
| `unavailable` | "Serviço temporariamente indisponível. Tente novamente em instantes." |
| `network` / `unexpected` | "Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento." |

- `validation`: além da mensagem, a página reconsulta o material (conversões e estado podem ter
  mudado).
- Resultado incerto: a página recarrega saldo, histórico (página 1) e disponibilidade; nova
  tentativa com os mesmos dados reutiliza a chave; editar qualquer campo (inclusive a unidade)
  gera chave nova.
- Sucesso: fecha, anuncia "Movimento registrado.", saldo = `balance_after`, histórico volta à
  página 1, disponibilidade recarregada; foco volta ao botão "Registrar movimento".
- Alterações não salvas: confirmação de descarte ao fechar; troca de loja não acionável com o
  diálogo aberto (mecanismo existente).

## 6. Acessibilidade e 320 px

- Tabelas empilhadas com `data-label`; diálogo compartilhado (foco preso, Esc, `inert`); nada com
  largura fixa maior que a tela.
