# Decisões autônomas — Página de equipe

Decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções, escolha e
justificativa).

## D1 — Limitação de requisições (429) fora das mensagens próprias

- **Fase**: plan (Fase 4).
- **Contexto**: o spec citava "limitação de requisições" como recusa com mensagem própria, mas o
  contrato `openapi-admin-identity.yaml` v2.0.0 não documenta `429` em `GET /identity/team`,
  `PUT /identity/team/{user_id}/role`, `POST /identity/invitations` nem
  `DELETE /identity/team/{user_id}` (só no login, recuperação de senha e aceite de convite).
- **Opções**: (a) tratar `429` com `Retry-After` mesmo sem contrato; (b) tratar como falha
  genérica, como os demais status não documentados.
- **Escolha**: (b).
- **Justificativa**: o Princípio II da constituição proíbe presumir formatos não documentados, e os
  gateways existentes convertem status não documentados em `unexpected`. O spec (Edge Cases, FR-009,
  FR-011, SC-005) foi ajustado.

## D2 — Módulo `src/team/` separado de `src/identity/`

- **Fase**: plan (Fase 4).
- **Contexto**: a equipe pertence ao contexto de identidade no backend, mas o módulo
  `src/identity/` do painel cuida de sessão, loja ativa e navegação.
- **Opções**: (a) ampliar `IdentityGateway` e o slice de identidade; (b) novo módulo `src/team/`
  com porta, slice e telas próprios, reaproveitando `roleLabel`, `hasPermission` e o `settle`.
- **Escolha**: (b).
- **Justificativa**: segue o padrão de um módulo por área (`materials`, `materialStock`,
  `inventory`), não altera o comportamento da sessão (SOLID/ISP) e mantém o estado da equipe
  descartável na troca de loja sem tocar no slice de identidade.
- **Complemento (analyze, rodada 2)**: o `503` continua mapeado para "indisponível" em todas as
  rotas de equipe, mesmo onde o contrato não o lista, porque é o `COMMON_ERRORS` compartilhado por
  todos os gateways do painel (indisponibilidade geral do serviço, sem formato próprio); o `429`
  exige `Retry-After`, que o contrato só documenta nas rotas de autenticação e de aceite, e por
  isso fica como falha genérica.

## D3 — Correções do analyze (rodada 1)

- **Fase**: analyze (Fase 6).
- **Contexto**: o spec dizia que toda recusa da troca mantinha o diálogo e que toda recusa da
  remoção recarregava a lista; o contrato de UI fechava o diálogo no `not_found` da troca e só
  recarregava a lista no `403` da remoção.
- **Opções**: (a) alinhar o contrato de UI ao spec; (b) alinhar o spec ao contrato de UI.
- **Escolha**: (b).
- **Justificativa**: membro inexistente não pode receber novo papel (manter o diálogo só induziria
  a reenviar); na remoção, falha de rede/indisponibilidade é incerta e não deve fechar o diálogo
  nem disparar ações automáticas, enquanto o `403` indica estado divergente e pede recarga.
  Atualizados: spec (US2 cenários 5–6, US4 cenários 3–4, FR-010), contracts/ui-routes.md, tasks
  T008, T011, T016, T017, T033, T037.

## D4 — Gates numa cópia da árvore e reaproveitamento dos serviços locais

- **Fase**: implement (T043 e T044).
- **Contexto**: já havia um `next dev` (porta 5173) e um `fdc_backend` (porta 3000, base
  `fdc_admin_stage15`) no ar, não iniciados por esta execução; `npm ci` na árvore derruba o dev
  server.
- **Opções**: (a) parar e reiniciar os processos; (b) rodar os gates numa cópia da árvore e usar os
  serviços já no ar na validação manual.
- **Escolha**: (b).
- **Justificativa**: só se param processos iniciados pela própria execução; a cópia tem o mesmo
  conteúdo e roda o `npm ci` do zero. O `sqlx migrate run` previsto foi executado na base
  dedicada e aplicou a migration 35 (`material photo`) do backend.

## D5 — Detalhes de interface não fixados pelo contrato

- **Fase**: implement.
- **Contexto**: o contrato não diz como fechar os diálogos na troca de loja, nem pede aviso de
  descarte no convite, nem ícone próprio no menu; T015 citava um mock de `next/navigation`.
- **Opções**: (a) reagir a cada ação em cada diálogo, com guarda de alterações e ícone novo; (b) o
  mínimo: remontar o conteúdo da página quando a versão de contexto muda, sem guarda nem ícone, e
  simular `next/navigation` só nos testes que renderizam o shell.
- **Escolha**: (b).
- **Justificativa**: uma única chave cobre diálogos, avisos e expansões (FR-012); a guarda e o
  ícone não estão no spec ("Materiais" também usa o ícone padrão) e a tela não usa o roteador.

