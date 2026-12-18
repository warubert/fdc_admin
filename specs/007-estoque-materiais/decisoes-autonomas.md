# Decisões autônomas — Etapa 9 (estoque de materiais)

Decisões tomadas sem consulta ao usuário depois do clarify, conforme a regra de autonomia da
skill `desenvolver-com-speckit`. Cada entrada registra fase, contexto, opções, escolha e
justificativa.

## D1 — Permissão de leitura de estoque do `production_manager`

- **Fase**: analyze (rodada 1).
- **Contexto**: ADR-003 e o P1-111 do backend dizem que o `production_manager` recebe
  "`inventory.read`", nome que não existe no catálogo de permissões usado pelo painel
  (`inventory.stock.read`, `inventory.stock.adjust`, `inventory.costs.read`).
- **Opções**: (a) tratar como `inventory.stock.read`; (b) tratar o papel como sem leitura de
  estoque; (c) parar e consultar o backend.
- **Escolha**: (a), só nas fixtures de teste do perfil.
- **Justificativa**: o painel decide exclusivamente pelas permissões que a sessão devolve
  (Princípio I), então o código não depende do nome do papel; o texto do ADR fala em "consultar
  saldos", o que corresponde a `inventory.stock.read`. A validação manual com uma conta real do
  papel confirma o comportamento.

## D2 — Saída após troca de loja com hook local

- **Fase**: analyze (rodada 1).
- **Contexto**: `MaterialDetailScreen` e `VariantStockScreen` têm cada um um
  `useLeaveAfterTenantSwitch` local.
- **Opções**: extrair um hook compartilhado; repetir o padrão localmente.
- **Escolha**: hook local em `MaterialStockScreen` com o sinal `listRequired` do slice `materials`.
- **Justificativa**: extrair alteraria duas telas já aceitas fora do escopo da etapa (Princípio
  VII); o padrão local já está testado.

## D3 — Ordem de carga e textos do botão de nova tentativa

- **Fase**: implement (rodada 1).
- **Contexto**: o contrato de UI cita "Tentar de novo" para a falha do material e diz "mesmos
  textos da página do material", que usa "Tentar novamente".
- **Opções**: (a) "Tentar de novo" em tudo; (b) "Tentar novamente" só na falha do material.
- **Escolha**: (b); saldo, histórico e disponibilidade usam "Tentar de novo".
- **Justificativa**: o contrato manda reaproveitar os textos da página do material para a falha do
  material; os demais seguem a etapa 7. Material, saldo, histórico e disponibilidade são
  consultados em paralelo (research R2), sem esperar o material.

## D4 — Falha de recarga mantém o saldo anterior visível

- **Fase**: implement (rodada 1).
- **Contexto**: o data-model manda manter o valor anterior do mesmo material ao recarregar (US1,
  cenário 6), mas "Registrar movimento" exige saldo "pronto".
- **Opções**: mostrar o valor antigo também em falha; esconder o valor em falha.
- **Escolha**: o valor anterior continua visível (`data` preservado), e a ação de registrar só
  aparece com o saldo em `ready`.
- **Justificativa**: não apaga o que o usuário já viu e impede registrar sobre um saldo que a
  última consulta não confirmou.

## D5 — 503 só na disponibilidade

- **Fase**: implement (rodada 1).
- **Contexto**: o gateway de variantes mapeia `503` por `COMMON_ERRORS`; o contrato do gateway de
  materiais lista `503 → unavailable` apenas para a disponibilidade.
- **Opções**: reaproveitar `COMMON_ERRORS`; seguir a tabela do contrato.
- **Escolha**: seguir a tabela (saldo, histórico e registro: `503` → `unexpected`).
- **Justificativa**: "não presuma status fora dos contratos"; qualquer status não listado vira
  `unexpected`.

## D6 — Gateway implementado por inteiro junto das primeiras tarefas

- **Fase**: implement (rodada 1).
- **Contexto**: `record` e `getAvailability` ficam no mesmo arquivo de `getBalance`/`listMovements`.
- **Escolha**: os quatro métodos foram escritos juntos; os testes de `record` e `getAvailability`
  (T029, T039) foram adicionados em seguida e validados por mutação (troca do cabeçalho de
  idempotência faz o teste falhar). Idem para `reservationRemaining`/`reservationOriginLabel` e as
  mensagens (T023).
- **Justificativa**: evita um arquivo temporário incompleto; o desvio do ciclo vermelho-verde
  estrito fica registrado aqui.
