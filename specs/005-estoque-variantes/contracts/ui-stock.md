# Contrato de interface: estoque da variante

Textos sem dependência de React em `inventory/ui/stockMessages.ts`, sem texto do servidor. Estilos
com os módulos existentes (`shared/ui/styles.ts`, `catalog/ui/catalogStyles.ts`); combinação nova
reutilizada → `inventory/ui/stockStyles.ts`. Testes localizam por papel, rótulo e texto.

## 1. Tabela de variantes da página do produto (`/produtos/[produtoId]`)

- Só com `inventory.stock.read`: nova coluna **"Estoque"** (`<th scope="col">Estoque</th>`,
  `data-label="Estoque"`), entre "Preço" e "Estado". Sem a permissão, a coluna não existe e nenhuma
  consulta de saldo é feita.
- Célula (`VariantStockCell`, em `inventory/ui`):

| Situação | Conteúdo |
| -------- | -------- |
| não pedido / `loading` | "Carregando estoque…", `aria-busy="true"` na célula |
| `ready` | `formatQuantity(q)` ("12 un.") e o link "Estoque" |
| `failed` | "Estoque indisponível." e botão "Tentar de novo" (`aria-label="Tentar carregar o estoque de {SKU}"`) e o link "Estoque" |

- Link "Estoque": `<a href="/produtos/{produtoId}/variantes/{varianteId}/estoque"
  aria-label="Estoque de {SKU}">Estoque</a>`, em variantes ativas e arquivadas.

## 2. Página de estoque da variante

Rota: `/produtos/[produtoId]/variantes/[varianteId]/estoque` (`app/(painel)/produtos/[produtoId]/
variantes/[varianteId]/estoque/page.tsx`, Suspense + `VariantStockScreen`). A área "Produtos"
continua marcada na navegação (sub-rota).

- Sem `catalog.products.read` ou sem `inventory.stock.read`: `<AccessDenied />`.
- Identificadores inválidos (não UUID), produto `404`, variante não localizada (R4): título
  "Esta variante não está disponível." e link "Voltar aos produtos".
- Carregando produto/variante: "Carregando…" (`role="status"`).
- Cabeçalho: sobretítulo "Estoque", título `{SKU}` (`<h1>`, focável), linha com nome do produto,
  opções e estado ("Ativa"/"Arquivada"); link "Voltar ao produto" (`/produtos/{produtoId}`).
- Saldo: "Saldo atual" e `formatQuantity` (ou "Carregando estoque…" / "Estoque indisponível." com
  "Tentar de novo").
- Ação "Registrar movimento" (`buttonClass` primário): só com `inventory.stock.adjust`, só em
  variante ativa e só com saldo `ready`.
- Região de status única da página (`role="status"`): "Movimento registrado." no sucesso;
  "Esta variante não está mais disponível." após `not_found` no registro.
- Troca de loja: volta à lista de produtos da nova loja (mesmo mecanismo da página do produto).

## 3. Histórico (`StockMovementsTable`)

- Título de seção "Movimentos" (`<h2>`).
- Tabela com colunas: "Data", "Tipo", "Quantidade", "Motivo", "Observação", "Saldo após"
  (`data-label` em cada célula para 320 px).
  - Data: `formatOccurredAt` (ex. "18/12/2026, 14:05").
  - Tipo: "Entrada", "Saída", "Ajuste".
  - Quantidade: `formatDelta` ("+10", "−3"; sinal de menos U+2212).
  - Motivo: `reasonLabel`.
  - Observação: texto ou "—".
  - Saldo após: `formatQuantity`.
- Carregando: "Carregando movimentos…" (`role="status"`).
- Vazio na página 1: "Nenhum movimento registrado."; vazio em página > 1: "Não há movimentos mais
  antigos."
- Falha: "Não foi possível carregar os movimentos." + "Tentar de novo".
- Paginação (`nav aria-label="Páginas de movimentos"`): "Mais recentes" (página > 1) e "Mais
  antigos" (`hasNext` e próximo deslocamento ≤ 10.000); indicação "Página {n}".

## 4. Diálogo `MovementFormDialog`

- Título "Registrar movimento"; descrição "{SKU} · Saldo atual: {n} un.".
- Campos (todos com `<label>`; erros com `aria-invalid` e `aria-describedby`):
  1. **Tipo** — grupo de rádio (`fieldset`/`legend` "Tipo"): "Entrada", "Saída", "Ajuste";
     padrão "Entrada".
  2. **Quantidade** (`type="text"`, `inputMode="numeric"`, `autoComplete="off"`); dica por tipo:
     entrada/saída "Unidades inteiras, maior que zero."; ajuste "Diferença com sinal. Ex.: -2 ou
     +5." Em ajuste válido, texto "Saldo previsto: {n} un." (e "O saldo ficaria negativo." quando
     < 0, sem bloquear).
  3. **Motivo** — `<select>` com "Selecione…" e os sete motivos manuais (rótulos do data-model).
  4. **Observação** — `<textarea>` sem `maxLength` (o limite é validado com mensagem), contador
     "{n}/500"; rótulo "Observação
     (obrigatória para Outro)" quando motivo `other`, senão "Observação (opcional)".
  5. **Custo unitário (R$)** — só com `inventory.costs.read` + `inventory.stock.adjust` e só em
     entrada ou ajuste com quantidade positiva; opcional; dica "Opcional. Até seis casas decimais.
     Ex.: 12,345678".
- Erros de campo:

| Campo / erro | Texto |
| ------------ | ----- |
| quantidade `required` | "Informe a quantidade." |
| quantidade `invalid` | "Use apenas números inteiros." |
| quantidade `zero` | "A quantidade não pode ser zero." |
| quantidade `negative_not_allowed` | "Informe um número maior que zero. Para reduzir, use Saída ou Ajuste." |
| quantidade `too_large` | "Quantidade acima do permitido (até 9 dígitos)." |
| motivo `required` | "Selecione o motivo." |
| observação `required_for_other` | "Descreva o motivo na observação." |
| observação `too_long` | "Use no máximo 500 caracteres." |
| custo `invalid` | "Valor inválido. Ex.: 12,50 ou 0,125." |
| custo `negative` | "O custo não pode ser negativo." |
| custo `too_many_decimals` | "Use no máximo seis casas decimais." |
| custo `too_large` | "Valor acima do permitido (até 12 dígitos antes da vírgula)." |
| custo `ambiguous_dot` | "Use vírgula para separar as casas decimais." |

- Botões: "Cancelar" e "Registrar" (desabilitado enquanto envia; formulário `aria-busy`). Um
  envio por confirmação.
- Mensagens gerais (`role="alert"`), diálogo fica aberto com os dados:

| Erro | Texto |
| ---- | ----- |
| `conflict` | "O movimento foi recusado: o saldo ficaria negativo ou fora do limite. Confira o saldo e o histórico." |
| `validation` | "O servidor recusou os dados do movimento. Revise os campos." |
| `forbidden` | "Você não tem permissão para esta ação." |
| `unauthorized` (sessão ativa) | "Não foi possível confirmar sua sessão. Envie novamente." |
| `unavailable` | "Serviço temporariamente indisponível. Tente novamente em instantes." |
| `network` / `unexpected` | "Não foi possível confirmar se o movimento foi registrado. Tentar de novo usa a mesma chave e não duplica o movimento." |

- Resultado incerto: a página recarrega saldo e primeira página do histórico; nova tentativa com
  os mesmos dados reutiliza a chave; editar qualquer campo gera chave nova no próximo envio.
- `not_found`: fecha; status "Esta variante não está mais disponível."; a página relocaliza a
  variante (e mostra "Esta variante não está disponível." se ela sumiu).
- Sucesso: fecha, anuncia "Movimento registrado.", saldo = `balance_after`, histórico volta à
  página 1 recarregada; foco volta ao botão "Registrar movimento".
- Alterações não salvas: `useUnsavedChanges(dirty)` onde `dirty` = qualquer campo diferente do
  inicial; fechar pede `useConfirmDiscard`.

## 5. Acessibilidade e 320 px

- Tabelas no padrão empilhado (`TABLE_*` do catálogo, `data-label`).
- Diálogo `Dialog` compartilhado (foco preso, Esc, `inert` no fundo).
- Nenhum elemento com largura fixa maior que a tela.
