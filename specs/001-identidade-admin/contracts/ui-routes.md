# Contrato: rotas e componentes da interface

Superfície exposta ao usuário nesta etapa. Textos em pt-BR. Todos os componentes que usam o
store são Client Components (`'use client'`).

## Rotas (App Router)

| Rota | Arquivo | Acesso | Comportamento |
|------|---------|--------|---------------|
| `/login` | `src/app/login/page.tsx` | Pública | `LoginForm`. Lê `returnTo` (Suspense). Se já autenticado, navega para `sanitizeReturnTo(returnTo)`. Exibe aviso conforme `endReason` (sessão expirada/encerrada, logout não confirmado). |
| `/` | `src/app/(painel)/page.tsx` | Autenticada + loja ativa | Página inicial da loja ("Visão geral") dentro do `AdminShell`. |
| `(painel)/*` | `src/app/(painel)/layout.tsx` | Autenticada | Envolve as páginas com `UnsavedChangesProvider`, `SessionExpiryWatcher`, `SessionGate` e `AdminShell`. Rotas das próximas etapas entram neste grupo. |
| desconhecida | `src/app/not-found.tsx` | Pública | Mantida (HTTP 404). |

## `SessionGate` (decisão por estado)

| Estado | Renderiza |
|--------|-----------|
| Antes da hidratação / servidor | Carregamento |
| `anonymous` | Carregamento e `router.replace('/login?returnTo=' + encodeURIComponent(caminho + query))` |
| Autenticado, primeira carga da identidade (`identity === null`) | Carregamento ("Carregando sua conta…") |
| Recarga da identidade com loja ativa (`refreshing = true`, ex.: após `handleForbidden`) | Mantém `children` montados (sem desmontar a página); indicador discreto no cabeçalho. Ao terminar, se a loja ativa deixou de ser válida, aplica as linhas abaixo |
| Primeira carga da identidade com falha (`status = failed`) | Erro com "Tentar novamente" (despacha `enterAfterLogin`) e "Sair". Falha numa recarga não chega aqui: a página continua e o indicador do cabeçalho some |
| `TenantEntry = none` | `NoTenantNotice` (mensagem + Sair) |
| `TenantEntry = auto` em andamento | Carregamento ("Abrindo sua loja…") |
| `TenantEntry = choose`, ou `auto` falhou | `TenantPicker` (lista nome + papel, erro se houver) |
| Troca de loja em andamento **com loja ativa anterior** | Overlay de bloqueio "Trocando de loja…" (sem interação; `aria-busy`). Sem loja ativa (seleção automática ou pelo `TenantPicker`), vale "Abrindo sua loja…" ou o estado desabilitado do `TenantPicker` |
| Loja ativa | `children` |

## Componentes

| Componente | Responsabilidade | Requisitos |
|------------|------------------|-----------|
| `LoginForm` | E-mail/senha, envio único, mensagens por `IdentityError`, contagem regressiva do 429, limpa senha após tentativa, mantém e-mail | FR-001…006, História 4 |
| `TenantPicker` | Lista lojas (nome, papel), seleciona via `selectTenant`, desabilita durante a troca | FR-013, FR-014, FR-018, FR-019 |
| `TenantSwitcher` | No cabeçalho; com 2+ lojas abre a lista; com 1 mostra só a loja; chama `confirmDiscard()` antes de trocar | FR-015, FR-026 |
| `AdminShell` | Cabeçalho persistente (e-mail, loja, papel, `TenantSwitcher`, Sair) e navegação por `selectNavigationAreas` | FR-021, FR-022, FR-024 |
| `LogoutButton` | `confirmDiscard()` e depois `logout` | FR-011, FR-012, FR-026 |
| `SessionExpiryWatcher` | Agenda e verifica a expiração (ver research R7) | FR-009 |
| `UnsavedChangesProvider` / `useUnsavedChanges(isDirty)` / `useConfirmDiscard()` | Registro de formulários sujos e diálogo acessível de confirmação | FR-026 |
| `AccessDenied` / `NotFoundNotice` | Mensagens de 403/404 sem revelar dados de outra loja | FR-023 |

## Mensagens (por `IdentityError.kind`, no login)

Cada tipo de falha tem mensagem distinta (FR-005).

| Kind | Mensagem |
|------|----------|
| `invalid_credentials` | "E-mail ou senha incorretos." |
| `validation` | "Verifique o e-mail e a senha informados." |
| `rate_limited` | "Muitas tentativas. Tente novamente em N s." (contagem regressiva) |
| `unavailable` | "Serviço temporariamente indisponível. Tente novamente em instantes." |
| `network` | "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." |
| `unexpected` | "Não foi possível entrar. Tente novamente." |

Avisos na tela de login por `endReason`: `expired`/`revoked` → "Sua sessão terminou. Entre
novamente."; `logout_unconfirmed` → "Você saiu, mas não foi possível confirmar o encerramento
no servidor. A sessão pode continuar válida até expirar."

## Acessibilidade e layout

- Formulário com `<label>` associado, erros em `role="alert"`, foco no primeiro erro.
- Diálogo de confirmação com foco preso e `Esc` cancelando.
- Sem rolagem horizontal a partir de 320 px de largura (FR-024).
