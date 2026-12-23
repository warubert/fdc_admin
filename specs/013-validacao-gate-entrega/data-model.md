# Data Model: Validação do gate de entrega

Esta etapa não cria entidades no painel nem no backend. O "modelo" descreve os registros da
validação: o roteiro executado, os perfis e o registro de problemas em `problemas.md`.

## Perfil de validação

| Campo        | Descrição                                                                  |
| ------------ | -------------------------------------------------------------------------- |
| chave        | `P`, `Q` ou `R`                                                            |
| papel / loja | P: `owner` da Loja Alfa e `catalog_manager` da Loja Beta; Q: `auditor` da Alfa; R: `catalog_manager` da Alfa |
| origem       | P: `bootstrap-owner` (+ membership da Beta por SQL); Q e R: convite real   |
| credencial   | só no arquivo de contas em `VAL_DIR` (600); nunca no repositório          |

## Jornada e passo

- **Jornada**: `V` (Venda) ou `F` (Fabricação); repetições `V/F-Q`, `V/F-R`, `T` (troca de loja).
- **Passo**: id (`V1`…`V8`, `F1`…`F14`, `Q*`, `R*`, `T*`), ação, resultado esperado, resultado
  observado, valores conferidos com a API (exibido × API), situação (`passou`, `falhou`,
  `bloqueio externo`).

Transições de um passo: `pendente → passou | falhou`; `falhou → passou` somente depois da correção
do problema e da repetição da jornada a partir daquele passo.

## Problema (`problemas.md`)

| Campo        | Regra                                                                                  |
| ------------ | -------------------------------------------------------------------------------------- |
| id           | `PB-NNN`, sequencial                                                                   |
| passo        | id do passo em que apareceu                                                            |
| perfil       | P, Q ou R (e loja)                                                                     |
| descrição    | o que aconteceu × o que era esperado, sem credenciais nem dados pessoais               |
| evidência    | texto da tela, requisição/resposta (sem cabeçalhos de autorização) ou captura em `VAL_DIR` |
| gravidade    | `bloqueante` (impede a jornada ou viola segurança, isolamento, permissão ou integridade) ou `não bloqueante` |
| causa        | `painel`, `backend` ou `ambiente`                                                      |
| decisão      | `corrigido` (bloqueante do painel), `pendência Parte 2` ou `bloqueio externo`          |
| teste        | caminho do teste que falhava antes da correção (obrigatório quando `corrigido`)        |
| reexecução   | passo a partir do qual a jornada foi repetida e resultado                              |

Regras:

- Todo bloqueante de causa `painel` termina `corrigido`, com teste e reexecução.
- Bloqueante de causa `backend` ou que exija capacidade de etapa futura termina `pendência Parte 2`
  com decisão proposta, e a jornada registra o contorno ou o ponto de parada.
- Não bloqueantes terminam `pendência Parte 2`, sem correção nesta etapa.

## Evidência da etapa

Resumo no plano do Admin ("Evidências da etapa 15"): ambiente (base, commit do backend, contas sem
credenciais), passos executados e resultado, valores conferidos, problemas por gravidade e decisão,
gates com resultado real, pendências movidas para "Pontos a resolver" e aceite do lojista.
