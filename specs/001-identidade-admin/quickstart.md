# Quickstart: validar a Etapa 3 (Identidade)

Guia de validação ponta a ponta. Detalhes de comportamento em [contracts/](contracts/) e
[data-model.md](data-model.md); cenários de aceite em [spec.md](spec.md).

## Pré-requisitos

- Node conforme `.nvmrc` e dependências do lockfile.
- Backend do repositório irmão `../fdc_backend` preparado como na
  [Etapa 1 do plano do Admin](../../docs/frontend_admin_plano.md#como-repetir), em uma base
  **nova e dedicada**, com `CORS_ALLOWED_ORIGINS=http://localhost:5173`.
- Contas de teste (criadas em ambiente local, senhas fora do repositório e do histórico do
  shell):
  - **A — proprietário com duas lojas**: proprietário da loja do bootstrap e membro de uma
    segunda loja com papel diferente.
  - **B — perfil sem escrita** (`auditor`) com uma única loja.
  - **C — sem loja**, se o backend permitir criá-la localmente; caso contrário, validar só pelos
    testes automatizados.

> A criação da segunda loja e das contas B/C depende dos procedimentos do backend (bootstrap e
> convites com MailCatcher). Se algum não estiver disponível, registre o bloqueio no relato
> final em vez de improvisar dados.

## 1. Verificações automatizadas

A partir de `frontend/`:

```bash
npm ci
npm test
npm run lint
npm run format:check
npm run api:generate && git diff --exit-code -- src/api/generated
npm run build
```

Esperado: todos passam; os testes cobrem domínio (`src/identity/domain`), slices/selectors,
thunks com gateway fake (incluindo descarte por `tenantContextVersion`), gateway HTTP com
`fetch` simulado e componentes interativos (login, 429, seletor, troca, confirmação, logout).

## 2. Executar localmente

```bash
# backend (no repositório irmão): cargo run   → conferir /api/v1/health/ready
cd frontend && npm run dev                      # http://localhost:5173
```

## 3. Roteiro manual contra o backend local

| # | Ação | Resultado esperado | Spec |
|---|------|--------------------|------|
| 1 | Abrir `http://localhost:5173/` sem sessão | Redireciona para `/login?returnTo=%2F` | US2, FR-027 |
| 2 | Entrar com senha errada | "E-mail ou senha incorretos.", senha limpa, e-mail mantido | US1-4 |
| 3 | Entrar com conta **B**, cronometrando do carregamento de `/login` até o painel e contando as interações (digitar e-mail, digitar senha e enviar contam como 3) | Abre direto na loja (seleção automática), cabeçalho com e-mail, loja e "Auditor"; ≤ 30 s e ≤ 3 interações | US1-2, FR-021, SC-001 |
| 4 | Recarregar a página | Volta ao login; após entrar, retorna ao mesmo endereço. *Desde a emenda de 2026-12-15 (ADR-014): continua no mesmo endereço e na mesma loja, sem novo login* | US2-4, US1-7 |
| 5 | Sair | Login exibido; requisição seguinte com o token antigo retorna 401 (sessão revogada) | US2-1 |
| 6 | Entrar com conta **A** sem loja ativa | Seletor com as duas lojas (nome e papel) | US1-1 |
| 7 | Selecionar loja 1, depois trocar para loja 2 pelo cabeçalho | Bloqueio "Trocando de loja…", depois nome/papel/áreas da loja 2 | US3-1 |
| 8 | Com DevTools → Network em "Slow 3G", iniciar troca e voltar rapidamente | Nenhuma resposta da loja anterior aparece após a confirmação | US3-4, SC-002 |
| 9 | Revogar a sessão no servidor (concluir uma redefinição de senha da conta pelo MailCatcher local, que revoga as sessões ativas) e, na aba ainda aberta com a conta **A**, tentar trocar de loja | Volta ao login com "Sua sessão terminou." | US2-2 |
| 10 | Parar o backend e clicar em Sair | Login com aviso de logout não confirmado | US2-5 |
| 11 | Com o backend parado, tentar entrar | Mensagem de indisponibilidade, e-mail mantido | US4-2 |
| 12 | Enviar mais de 30 logins em 1 minuto | Envio bloqueado com contagem regressiva; reabilita sozinho ao final | US4-1, SC-006 |
| 13 | Abrir `/login?returnTo=https://exemplo.com` e entrar | Vai para a página inicial do painel | FR-027 |
| 14 | DevTools → Application: Local/Session Storage e Cookies | Nenhum token, e-mail ou estado do painel | FR-010, SC-007 |
| 15 | Console do navegador durante todo o roteiro | Nenhum token, senha ou cabeçalho `Authorization` | FR-010, SC-007 |
| 16 | Largura 320 px em login, seletor e painel | Sem rolagem horizontal | FR-024 |

## 4. Registro

Registrar no relato final: data, contas usadas (sem credenciais), resultados de cada linha,
bloqueios (ex.: conta C indisponível) e problemas encontrados, como pede o gate de entrega do
plano do Admin.
