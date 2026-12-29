# Data Model: Validação da Parte 2

Nenhuma entidade nova no painel nem no backend. Este modelo descreve os registros da validação.

## Conta

| Chave | Loja Alfa | Loja Beta | Origem |
| --- | --- | --- | --- |
| P | `owner` | `owner` | bootstrap; Beta por SQL |
| A | `auditor` | — | convite |
| C | `catalog_manager` | `inventory_manager` | convites |
| I | `inventory_manager` | — | convite |
| K | `customer_manager` | — | convite |

`Conta.credencial`: só em `SEC_DIR/contas.json` (600).

## Passo

`Passo.id` (ver [roteiro](contracts/roteiro-jornadas.md)), `Passo.esperado`, `Passo.observado`,
`Passo.valores` (exibido × API) e `Passo.situação`: `passou`, `falhou` ou `bloqueio externo`.
Um passo `falhou` só vira `passou` depois da correção e da repetição.

## Problema (`problemas.md`)

| Campo | Regra |
| --- | --- |
| `Problema.id` | `PB-NNN`, sequencial |
| `Problema.passo` / `Problema.papel` | passo, conta e loja |
| `Problema.descrição` | observado × esperado, sem credenciais nem dados pessoais |
| `Problema.evidência` | texto da tela, requisição sem autorização ou captura em `VAL_DIR` |
| `Problema.gravidade` | `bloqueante` (impede a jornada ou viola segurança, isolamento, permissão ou integridade) ou `não bloqueante` |
| `Problema.causa` | `painel`, `backend` ou `ambiente` |
| `Problema.decisão` | `corrigido`, `pendência` (com proposta) ou `bloqueio externo` |
| `Problema.teste` | teste que falhava antes; obrigatório quando `corrigido` |
| `Problema.reexecução` | passos repetidos e resultado; obrigatório quando `corrigido` |

Todo `bloqueante` de causa `painel` termina `corrigido`. Os demais não são corrigidos aqui.
