# Contrato de UI: área "Recursos"

Textos em português; testes localizam por papel, rótulo e texto, nunca por classe. Toda tela tem
carregando, falha com "Tentar novamente", lista vazia e sem permissão; 320 px sem rolagem
horizontal; avisos de sucesso numa região `role="status"`; erros de campo com `aria-invalid` e
`aria-describedby`; formulários ocupados com `aria-busy` e botão desabilitado.

## Navegação

- Item "Recursos" (`/recursos`) na navegação principal com `resources.read` **ou**
  `resources.employees.read`; ativo em `/recursos` e sub-rotas.
- `ResourcesNav` (links internos, `aria-current="page"` no ativo): "Centros de trabalho",
  "Máquinas", "Funções" (com `resources.read`) e "Colaboradores" (com
  `resources.employees.read`).
- `/recursos`: vai para a primeira entrada permitida; sem nenhuma, "Você não tem permissão para
  acessar esta área.".
- Endereço de uma entrada sem a permissão: "Você não tem permissão para acessar esta área." e
  nenhuma consulta.

## Listas (`/recursos/centros`, `/maquinas`, `/funcoes`, `/colaboradores`)

| Lista         | Colunas                                                 | Filtros (endereço)           | Vazio                                   |
| ------------- | ------------------------------------------------------- | ---------------------------- | --------------------------------------- |
| Centros       | Nome (link para a página), Código, Estado               | `pagina`, `estado`           | "Nenhum centro de trabalho cadastrado." |
| Máquinas      | Nome (link), Código, Centro (código), Estado            | `pagina`, `estado`, `centro` | "Nenhuma máquina cadastrada."           |
| Funções       | Nome, Estado, ações (Editar, Inativar/Reativar)         | `pagina`, `estado`           | "Nenhuma função cadastrada."            |
| Colaboradores | Nome, Função, Matrícula ("—" se ausente), Estado, ações | `pagina`, `estado`           | "Nenhum colaborador cadastrado."        |

- Filtro de estado: "Todos", "Ativos", "Inativos" (mesmo componente visual de materiais).
- Paginação com "Página anterior"/"Próxima página", como nas listas de materiais.
- Ação "Novo centro de trabalho", "Nova máquina", "Nova função", "Novo colaborador" só com a
  permissão de escrita correspondente.
- Máquinas sem centro ativo: no lugar de "Nova máquina", "Cadastre ou reative um centro de
  trabalho antes de criar máquinas." com link "Centros de trabalho".
- Colaboradores sem função ativa: "Cadastre ou reative uma função antes de criar colaboradores."
  com link "Funções" (se `resources.read`). Sem `resources.read`: "Você precisa de permissão para
  consultar funções para cadastrar colaboradores." (sem ação de criar/editar).

## Página do centro (`/recursos/centros/[centroId]`)

- Cabeçalho: nome, código, estado; descrição (ou "Sem descrição").
- Ações (com `resources.manage`): "Editar", "Inativar"/"Reativar".
- Seção "Taxa de mão de obra" (só com `resources.read` + `inventory.costs.read`):
  - "Taxa vigente hoje": "R$ 25,50 por hora desde 01/12/2026" ou "Sem taxa vigente".
  - Tabela "Histórico de taxas": Valor por hora, Início, Fim ("até DD/MM/AAAA"/"sem fim"),
    Situação (Vigente/Futura/Encerrada/Cancelada), Cancelada em; ação "Cancelar taxa" só nas
    futuras e com `resources.manage` + `inventory.costs.read`. Vazio: "Nenhuma taxa registrada.".
    Paginação local de 25; aviso de histórico truncado acima de 1.000 taxas.
  - "Incluir taxa" (com `resources.manage` + `inventory.costs.read` e centro ativo); centro
    inativo: "Centros inativos não recebem taxas novas.".
- Identificador inválido ou `404`: "Este recurso não está disponível." com link para a lista.

## Página da máquina (`/recursos/maquinas/[maquinaId]`)

- Cabeçalho: nome, código, centro (código, com "(inativo)" quando o índice indicar), estado.
- Ações como no centro; seção "Taxa de máquina" com a taxa vigente (total e três componentes) e
  histórico com colunas Depreciação, Energia, Manutenção, Total por hora, Início, Fim, Situação,
  Cancelada em. Em telas estreitas, a tabela vira lista de cartões (sem rolagem horizontal).

## Diálogos

| Diálogo                     | Campos                                                 | Regras                                                                          |
| --------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Centro (criar/editar)       | Nome, Código, Descrição                                | limites de FR-003; código repetido junto a Código                               |
| Máquina (criar/editar)      | Nome, Código, Centro de trabalho (select)              | só ativos + atual inativo "(inativo)"; aviso de índice truncado                 |
| Função (criar/editar)       | Nome                                                   | nome repetido junto a Nome                                                      |
| Colaborador (criar/editar)  | Nome, Função (select), Matrícula (opcional)            | matrícula repetida junto a Matrícula                                            |
| Mudança de estado           | confirmação                                            | texto de consequências por recurso (FR-007)                                     |
| Incluir taxa de mão de obra | Valor por hora (R$), Início da vigência (data)         | nota "As datas de vigência seguem o calendário UTC."; "Data mínima: DD/MM/AAAA" |
| Incluir taxa de máquina     | Depreciação, Energia, Manutenção (R$ por hora), Início | "Total previsto: R$ X por hora" quando os três forem válidos                    |
| Cancelar taxa               | confirmação                                            | "A taxa de DD/MM/AAAA continuará no histórico como cancelada."                  |

## Mensagens (por situação)

| Situação                           | Mensagem                                                                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `duplicate_code` (centro)          | "Já existe um centro de trabalho com esse código."                                                                                                             |
| `duplicate_code` (máquina)         | "Já existe uma máquina com esse código."                                                                                                                       |
| `duplicate_name`                   | "Já existe uma função com esse nome."                                                                                                                          |
| `duplicate_registration_code`      | "Já existe um colaborador com essa matrícula."                                                                                                                 |
| `inactive_reference` (máquina)     | "Esse centro de trabalho está inativo. Escolha um centro ativo."                                                                                               |
| `inactive_reference` (colaborador) | "Essa função está inativa. Escolha uma função ativa."                                                                                                          |
| `404` da referência                | "Esse centro de trabalho não está mais disponível." / "Essa função não está mais disponível."                                                                  |
| `rate_not_after_latest`            | "A nova taxa precisa começar depois do início da última taxa."                                                                                                 |
| `rate_before_today`                | "A nova taxa não pode começar antes de hoje."                                                                                                                  |
| `inactive_resource`                | "Recursos inativos não recebem taxas novas."                                                                                                                   |
| `idempotency_key_reused`           | "Este envio conflita com um anterior. Confira o histórico e envie de novo."                                                                                    |
| `rate_already_effective`           | "Essa taxa já começou a valer e não pode ser cancelada."                                                                                                       |
| `409` sem código                   | "Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo."                                                                        |
| `422`                              | "Confira os dados informados."                                                                                                                                 |
| `403`                              | "Você não tem permissão para fazer isso."                                                                                                                      |
| `404` do recurso                   | "Este recurso não está disponível."                                                                                                                            |
| `503`                              | "O serviço está indisponível. Tente novamente em instantes."                                                                                                   |
| rede / inesperado em escrita       | "Não foi possível confirmar se a alteração foi salva. Recarregue para conferir antes de tentar de novo." (na taxa: "Tentar de novo" reenvia com a mesma chave) |
| rede / inesperado em consulta      | "Não foi possível carregar. Tente novamente."                                                                                                                  |

Erros de campo do valor de taxa: `required` "Informe o valor.", `negative` "O valor não pode ser
negativo.", `invalid` "Use apenas números, com vírgula para os centavos.", `too_many_decimals`
"Use no máximo seis casas decimais.", `too_large` "O valor máximo é 999.999.999,999999.",
`ambiguous_dot` "Use vírgula para as casas decimais.". Data: `required` "Informe a data de início.",
`invalid` "Data inválida.", `out_of_range` "Use uma data entre 01/01/2000 e 31/12/9999.".
