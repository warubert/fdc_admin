# Contrato: roteiro das jornadas do gate de entrega

Contrato de validação (interface do painel × resultado esperado). Cada passo é executado **pela
interface**; a coluna "Conferir" indica o que comparar com a API (mesma conta). Nomes de dados
usam o sufixo `S15` para identificar a validação. Valores sugeridos são exemplos e podem mudar,
desde que os decimais exercitem as casas exigidas.

## Jornada V — Venda (perfil P, Loja Alfa)

| Passo | Ação (interface)                                                       | Esperado                                                        | Conferir com a API |
| ----- | ---------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------ |
| V1    | Entrar em `/login` com P                                               | Seletor de loja (ou loja ativa) sem erro                         | `/identity` |
| V2    | Selecionar "Loja Alfa"                                                 | Cabeçalho mostra Loja Alfa / Proprietário; áreas conforme permissões | `PUT /identity/tenant` aceito |
| V3    | Criar categoria "Camisetas S15"                                         | Aparece na lista de categorias                                  | lista de categorias |
| V4    | Criar produto "Camiseta S15" com a categoria                            | Produto em rascunho com a categoria associada                   | produto e categorias do produto |
| V5    | Criar variante SKU `CAM-S15-P` (opção tamanho P)                        | Variante listada no produto                                     | variantes do produto |
| V6    | Definir preço `89,90`                                                   | "R$ 89,90" exibido                                              | preço = `"89.90"` |
| V7    | Registrar entrada de estoque de 10 unidades (motivo de entrada)         | Saldo 10                                                        | saldo |
| V8    | Conferir saldo e histórico                                              | Histórico com o movimento, motivo e data                        | histórico |

## Jornada F — Fabricação (perfil P, Loja Alfa, variante de V5)

| Passo | Ação (interface)                                                                 | Esperado                                                         | Conferir com a API |
| ----- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------ |
| F1    | Criar material "Malha S15" com unidade-base (ex.: `m`) e conversão (ex.: `rolo` = `50.000000`) | Material ativo com a conversão                                    | material e conversões |
| F2    | Registrar entrada de material (ex.: 2 rolos) com custo unitário por rolo (ex.: `450.123456`) | Saldo na unidade-base e valor exibidos sem arredondamento         | saldo, histórico e valor do material |
| F3    | Criar centro de trabalho "Costura S15" e taxa vigente (ex.: `42.50`/h)            | Taxa no histórico como vigente                                   | taxas do centro |
| F4    | Criar função "Costureira S15" e colaborador ligado a ela (pré-requisito do apontamento de mão de obra) | Colaborador ativo                                                | colaborador |
| F5    | Criar taxa de overhead vigente (ex.: `12.00`/h)                                   | Taxa vigente listada                                             | taxas de overhead |
| F6    | Na variante, criar rascunho de ficha com item "Malha S15" (quantidade e perda planejada) e operação no centro "Costura S15" (tempo por unidade) | Rascunho editável com item e operação                             | versão da ficha |
| F7    | Aprovar a versão                                                                  | Versão aprovada, vigente destacada, sem edição                   | versão aprovada |
| F8    | Consultar custo estimado                                                          | Composição completa, sem pendências                              | estimativa (componentes e total) |
| F9    | Fixar custo padrão                                                                | Padrão no histórico; resumo do produto com custo e margem         | padrão e resumo |
| F10   | Criar ordem da variante (ex.: 4 peças), planejar e consultar disponibilidade      | Ordem planejada; disponibilidade suficiente                      | ordem e disponibilidade |
| F11   | Liberar a ordem                                                                   | Ordem liberada; reserva do material visível na disponibilidade    | ordem e reservas |
| F12   | Iniciar ordem e operação; apontar consumo do material e mão de obra (colaborador de F4) | Apontamentos listados                                           | apontamentos |
| F13   | Entregar peças boas (ex.: 4), concluir e encerrar a ordem                          | Ordem encerrada                                                  | ordem e entregas |
| F14   | Abrir custo real e variação; abrir estoque da variante                            | Custo congelado com componentes; variação por componente; entrada de acabado com a quantidade entregue | custo real, variação, saldo e histórico da variante |

## Repetição Q — sem escrita (perfil Q, `auditor`, Loja Alfa)

| Passo | Ação                                                                                       | Esperado |
| ----- | ------------------------------------------------------------------------------------------ | -------- |
| Q1    | Abrir categorias, produto S15, variante (preço, estoque, ficha, custo)                      | Dados visíveis; nenhuma ação de criar, editar, ativar, arquivar, movimentar, definir preço, aprovar |
| Q2    | Abrir material S15 (estoque), centro S15, overhead                                         | Dados visíveis; nenhuma ação de escrita |
| Q3    | Abrir a ordem S15 (apontamentos, materiais, entregas, custo) e os relatórios                | Dados e custo visíveis (o `auditor` tem `costing.read`); nenhuma ação de planejar, liberar, apontar, entregar, encerrar ou estornar |
| Q4    | Colaborador                                                                                | Conforme `resources.employees.read` do papel (o `auditor` não a tem: nome do colaborador não aparece) |
| Q5    | Tentativa de escrita direta pela API com a conta Q (criar categoria, movimento de estoque)  | `403`, sem efeito nos dados |

## Repetição R — sem permissão de custo (perfil R, `catalog_manager`, Loja Alfa)

| Passo | Ação                                                                                       | Esperado |
| ----- | ------------------------------------------------------------------------------------------ | -------- |
| R1    | Abrir categorias, produto S15 e variante                                                   | Catálogo, preço e estoque da variante exibidos exatamente conforme as permissões que `/identity` devolve para o papel (o esperado é derivado delas antes da execução) |
| R2    | Tentar as telas de custo, estoque valorizado, produção e materiais por URL                  | Não oferecidas na navegação; por URL, acesso negado sem dados |
| R3    | Em todo o percurso                                                                         | Nenhuma requisição a custo (`/admin/costing/*`, valorização, campos de custo) nem valores de custo, valor de estoque ou margem |

## Repetição T — duas lojas (perfil P)

| Passo | Ação                                                                                       | Esperado |
| ----- | ------------------------------------------------------------------------------------------ | -------- |
| T1    | Na Beta (`catalog_manager`), criar categoria "Beta S15" pela interface                      | Categoria criada só na Beta |
| T2    | Com a lista de produtos da Alfa carregada, trocar para a Beta                               | Bloqueio "Trocando de loja…"; Beta sem dados da Alfa; sem áreas de custo e produção |
| T3    | Com uma consulta da Alfa atrasada (interceptação), trocar para a Beta                       | Resposta atrasada descartada; nada da Alfa na Beta |
| T4    | Voltar para a Alfa                                                                          | Dados da Alfa recarregados; categoria "Beta S15" ausente |

## Verificações transversais

- Console e logs do roteiro sem senha, e-mail das contas, token ou `Authorization`.
- Nenhuma mutação repetida automaticamente; cada mutação de estoque, valorização e produção leva
  `Idempotency-Key`.
- Custo ausente nunca aparece como zero.
