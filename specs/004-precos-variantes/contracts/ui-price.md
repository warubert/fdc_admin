# Contrato de interface: preço na página do produto

Rota inalterada: `/produtos/[produtoId]` (etapa 5). Mudanças na seção "Variantes".

## Tabela de variantes (`VariantTable`)

- Nova coluna **"Preço"** (`<th scope="col">Preço</th>`, `data-label="Preço"` nas células para
  o layout empilhado em 320 px), entre "Opções" e "Estado".
- Conteúdo da célula (`VariantPriceCell`, em `pricing/ui`):

| Situação            | Texto                                   | Extras                                           |
| ------------------- | --------------------------------------- | ------------------------------------------------ |
| não pedido/carregando | "Carregando preço…"                   | `aria-busy="true"` na célula                     |
| `priced`            | `formatBrl(amount)`, ex. "R$ 129,90"    | —                                                |
| `missing`           | "Sem preço"                             | —                                                |
| `failed`            | "Preço indisponível."                   | botão "Tentar de novo" com `aria-label="Tentar carregar o preço de {SKU}"` |

- Ações (só com `catalog.products.write`, só em variante **ativa** e só com situação `priced` ou
  `missing`): botão "Definir preço" (`missing`) ou "Alterar preço" (`priced`), com
  `aria-label="Definir preço de {SKU}"`/`"Alterar preço de {SKU}"`, antes de "Editar" e
  "Arquivar".

## Diálogo `PriceFormDialog` (em `pricing/ui`)

- Título: "Definir preço" ou "Alterar preço"; subtítulo/descrição com o SKU da variante.
- Campo: rótulo "Preço (R$)", `type="text"`, `inputMode="decimal"`, `autoComplete="off"`; valor
  inicial `toPriceInputValue(atual)` ou vazio; dica "Use vírgula para os centavos. Ex.: 129,90".
- Erros do campo (`aria-invalid`, `aria-describedby`):

| Erro                | Texto                                                       |
| ------------------- | ----------------------------------------------------------- |
| `required`          | "Informe o preço."                                          |
| `negative`          | "O preço não pode ser negativo."                            |
| `too_many_decimals` | "Use no máximo duas casas decimais."                        |
| `too_large`         | "Valor acima do permitido (até 12 dígitos antes da vírgula)." |
| `invalid`           | "Valor inválido. Ex.: 129,90 ou 1.234,56."                  |
| servidor `422`      | "O servidor recusou o valor. Verifique o preço."            |

- Botões: "Cancelar" e "Salvar preço" (desabilitado enquanto envia; formulário `aria-busy`).
  Salvar sem alteração em "Alterar preço" não envia: fecha o diálogo sem aviso.
- Zero: ao salvar um valor zero, o formulário troca para a confirmação "A variante ficará com
  preço R$ 0,00." com "Confirmar preço zero" (envia) e "Voltar" (volta ao campo, valor mantido).
- Mensagens gerais (`role="alert"`), sem texto do servidor:

| Erro          | Texto                                                                          | Diálogo           |
| ------------- | ------------------------------------------------------------------------------ | ----------------- |
| `forbidden`   | "Você não tem permissão para esta ação."                                       | fica aberto       |
| `unauthorized` (sessão ainda ativa) | "Não foi possível confirmar sua sessão. Envie novamente." | fica aberto       |
| `unavailable` | "Serviço temporariamente indisponível. Tente novamente em instantes."          | fica aberto       |
| `network`/`unexpected` | "Não foi possível confirmar se o preço foi salvo. Confira antes de tentar de novo." | fica aberto; recarrega o preço da linha |
| `not_found`   | "Esta variante não está mais disponível." na região de status da página       | fecha; recarrega a lista |

- Sucesso: fecha, anuncia "Preço salvo." na região de status da página e a linha mostra o novo
  valor. Foco volta ao botão de origem (ou ao título da seção se ele sumir).
- Alterações não salvas: `useUnsavedChanges(text !== baseline)`; fechar pede `useConfirmDiscard`.
