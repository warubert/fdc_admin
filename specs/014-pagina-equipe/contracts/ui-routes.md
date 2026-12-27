# Contrato de interface: rota `/equipe`

## Navegação

- Item "Equipe" (`href: '/equipe'`) em `ADMIN_AREAS`, exibido só com `team.read`; ativo em
  `/equipe`.

## Página

- `frontend/src/app/(painel)/equipe/page.tsx` monta `TeamScreen` (Client Component).
- Sem `team.read`: `AccessDenied` (nenhuma consulta, nenhum e-mail).
- Cabeçalho: sobretítulo "IDENTIDADE", título `h1` "Equipe" (focável para retorno de foco) e, com
  `team.manage`, botão "Convidar membro".
- Região `role="status"` `aria-live="polite"`: "Carregando equipe…" no carregamento inicial e os
  avisos de sucesso.
- Durante a troca de loja (`selectIsSwitchingTenant`), nada é consultado; ao terminar, a lista da
  nova loja é carregada; diálogos abertos fecham quando a versão de contexto muda.

### Estados da lista

| Estado | Exibição |
| --- | --- |
| carregando sem itens | só o status "Carregando equipe…" |
| falha | `role="alert"` com a mensagem de lista + botão "Tentar novamente" |
| pronta | lista `<ul aria-label="Membros da equipe">` |
| recarregando com itens | itens com `aria-busy` |

(A lista nunca vem vazia para quem a vê — o próprio usuário é membro —, mas uma lista vazia mostra
"Nenhum membro encontrado." por segurança.)

### Item da lista

- E-mail; " (você)" quando `userId` é o do usuário logado; selo "Proprietário" quando `isOwner`.
- Papel: `roleLabel(role)`.
- Botão "Ver permissões de {e-mail}" / "Ocultar permissões de {e-mail}" com `aria-expanded`;
  quando expandido, lista com os rótulos de `permissionLabel` na ordem do servidor.
- Com `team.manage` e membro não proprietário: botões "Alterar papel de {e-mail}" e
  "Remover {e-mail}".

## Diálogo "Alterar papel"

- Título "Alterar papel"; descrição com o e-mail do membro.
- Seletor "Papel" com os 7 papéis atribuíveis, iniciado no papel atual (a ação só existe para
  membros não proprietários, cujo papel é sempre atribuível).
- Botões "Cancelar" e "Salvar papel". Mudar o seletor não envia nada. Salvar sem mudança fecha o
  diálogo sem enviar. Enquanto envia: botões desabilitados e "Salvando…".
- Sucesso: fecha, status "Papel de {e-mail} alterado para {papel}." e recarrega a lista.

## Diálogo "Convidar membro"

- Título "Convidar membro"; campos "E-mail" (`type="email"`, `autocomplete="off"`) e "Papel"
  (sem pré-seleção, opção vazia "Selecione um papel").
- Botões "Cancelar" e "Enviar convite"; enquanto envia: "Enviando…".
- Erros de campo com `aria-invalid` e `aria-describedby`: "Informe o e-mail.", "Informe um e-mail
  válido.", "Escolha um papel.".
- Sucesso: fecha, status "Convite enviado para {e-mail}. Ele vale até {data e hora}." (sem
  recarregar a lista).

## Diálogo "Remover membro"

- Título "Remover membro"; texto: "{e-mail} perde o acesso a esta loja imediatamente. Para voltar,
  será preciso um novo convite."
- Botões "Cancelar" e "Remover" (variante de perigo); enquanto envia: "Removendo…".
- Sucesso: fecha, status "{e-mail} foi removido da equipe.", recarrega a lista e o foco vai ao
  título.
- Recusa `403`: fecha, status "Não foi possível remover {e-mail}. A lista foi atualizada." e
  recarrega a lista (permissões recarregadas pelo `settle`).

## Mensagens de erro (`team/ui/teamMessages.ts`)

| Operação | kind | Texto |
| --- | --- | --- |
| lista | forbidden | Você não tem permissão para ver a equipe desta loja. |
| lista | unavailable | Serviço temporariamente indisponível. Tente novamente em instantes. |
| lista | network / unexpected | Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente. |
| lista | outros | Não foi possível carregar a equipe. |
| troca | forbidden | Você não tem permissão para alterar este membro. |
| troca | not_found | Este membro não faz mais parte da equipe. (o diálogo fecha e a lista recarrega) |
| troca | validation | Este papel não pode ser atribuído. |
| convite | conflict | Esta pessoa já faz parte da equipe. (no campo E-mail) |
| convite | validation | Não foi possível enviar. Verifique o e-mail e o papel. |
| convite | unavailable | O envio de convites não está disponível agora. Tente novamente mais tarde. |
| convite | forbidden | Você não tem permissão para convidar membros. |
| todas as mutações | unauthorized | Não foi possível confirmar sua sessão. Envie novamente. |
| todas as mutações | unavailable (troca/remoção) | Serviço temporariamente indisponível. Tente novamente em instantes. |
| todas as mutações | network / unexpected | Não foi possível confirmar se a alteração foi feita. Confira a lista antes de tentar de novo. (convite: "…se o convite foi enviado…") |

Mutações com erro mantêm o diálogo aberto e os dados escolhidos (exceto os casos indicados).
