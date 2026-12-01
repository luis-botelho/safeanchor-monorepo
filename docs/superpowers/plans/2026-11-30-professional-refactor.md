# Plano — refactor profissional e usável (2026-11-30)

Spec: `docs/superpowers/specs/2026-11-30-professional-refactor.md`.
Branch: `feat/professional-refactor` (de `develop`). Um commit semântico por task, PR para `develop`.

## Regras para todo implementador

- Sem Next.js/TypeScript/Tailwind, sem dependências novas, sem migration/seed, sem tocar em auth/consentimento/RBAC/CORS/CSP/SEO.
- Não renomear rotas, classes BEM verificadas, literais verificados, e-mails demo ou IDs `prov-carlos`/`marin-costa-azul`.
- Verificação de cada task: `npm.cmd run build` em `apps/frontend`, `npm.cmd test` em `apps/backend`, `npm.cmd run verify:local` na raiz. `verify:demo` só depois do deploy.
- `verify:local` proíbe `console.*` no frontend e exige `autoComplete="current-password"`.

## Task 1 — Docs honestos (S)

Arquivos: `docs/demo-apresentacao.md` (JWT 15 min em vez de 1 h; passo 6 = concluir com item reprovado gera inspeção sem certificado), `docs/superpowers/specs/2026-11-30-professional-refactor.md` (corrigir typo "F feedback"), `README.md` (se mencionar 1 h, alinhar).
Verificação: `git diff --check`.
Commit: `docs: align demo runbook with current behaviour`.

## Task 2 — Erro com saída nas telas core (S)

Arquivos: `src/views/DashboardPage.jsx`, `FleetPage.jsx`, `VesselDetailPage.jsx`, `MaintenancePage.jsx`, `DocumentsPage.jsx`, `InspectionsPage.jsx`, `MarinasPage.jsx` (passar `onRetry` para `ErrorState`, reutilizando a função de carga existente); `src/views/InspectionDetailPage.jsx` (trocar `<p>{error}</p>` por `ErrorState`); `src/views/ProviderDashboardPage.jsx` (`.catch` que seta erro) e `src/views/MarinaDashboardPage.jsx` (try/catch no `load`).
Critério: nenhum skeleton infinito; erro mostra `alert--error` + "Tentar novamente".
Verificação: build + verify:local.
Commit: `fix(ui): add retry to core error states`.

## Task 3 — Clímax da inspeção coerente (S)

Arquivo: `src/views/InspectionDetailPage.jsx` — `canComplete = allReviewed` (remover `&& !hasFailure`); texto do aviso e do botão passam a dizer que a conclusão sem certificado é permitida quando há item reprovado; substituir `alert()`/`confirm()` por estado inline com `ErrorState`/`role="status"`, mantendo o cancelamento com botão e cancel explícitos.
Critério: backend já devolve `certificate: null` quando há `failed`; UI deixa concluir e explica o motivo.
Verificação: build + backend `npm.cmd test` (inclui `documents.inspections`).
Commit: `fix(inspection): allow completing failed reviews without certificate`.

## Task 4 — Telas reais alcançáveis (M)

Arquivos: `src/router/AppRouter.jsx` e `src/components/AppShell.jsx`. Rotas/nav novas para `PreventiveMaintenancesPage`, `CreatePreventiveMaintenancePage`, `ChecklistTemplatesPage`, `CreateChecklistTemplatePage`, `ChecklistExecutionsPage`, `CreateChecklistExecutionPage`, `MaintenanceDashboardPage`, `InspectionHistoryPage`, `MaintenanceHistoryPage`. Manter todas as rotas existentes e o redirect final. Agrupar sob manutenção/inspeções no menu.
Critério: cada tela API-backed tenha URL estável e link no menu; nenhuma rota antiga removida.
Verificação: build + verify:local.
Commit: `feat(router): expose preventive and checklist screens`.

## Task 5 — Rotulagem real vs mock (S)

Arquivos: `src/components/AppShell.jsx` (rodapé: substituir "dados sincronizados com a API" por texto que distingue dados reais de demonstração), `src/views/DashboardPage.jsx` (bloco "SafeAnchor IA"/feed e prontidão com selo "em elaboração" e origem local), `src/views/ProviderDashboardPage.jsx` e `src/views/MarinaDashboardPage.jsx` (selo "dados de demonstração" nos números fixos), `src/views/PersonaDashboardPage.jsx` (aviso: trocar persona muda só a navegação na demonstração; permissões continuam por role/Party).
Critério: nenhuma área mock sem selo; `LGPD`, `wa.me`, `mailto:` e IDs demo intactos.
Verificação: build + verify:local.
Commit: `fix(ui): label mock surfaces as demonstration data`.

## Task 6 — Formulários e pesquisa com rótulos e teclado (M)

Arquivos: `src/components/VesselForm.jsx`, `DocumentForm.jsx`, `MaintenanceForm.jsx`, `PreventiveMaintenanceForm.jsx`, `ChecklistTemplateForm.jsx`, `ChecklistExecutionForm.jsx`, `src/views/NewInspectionPage.jsx` (`htmlFor`/`id` ou `aria-label`, `aria-invalid`/`aria-describedby` quando houver erro); `src/views/RegisterPage.jsx` (`role="alert"` no erro); `src/views/ResearchPage.jsx` (remover auto-advance de 300 ms; avisar quando o rascunho for retomado; controles com `<input type="radio"/checkbox">` em `<label>` ou roving tabindex; assinar `CONSENT_CHANGED_EVENT` como `PrivacyPage.jsx` já faz para evitar dois gates com o mesmo rótulo); `src/App.jsx` (ocultar `CookieNotice` em `/pesquisa`). Não alterar lógica de consentimento, nonce ou persistência.
Verificação: build + verify:local (preserva `consent-gate`, "Aceitar captura"/"Recusar captura").
Commit: `fix(a11y): label core forms and stabilize survey controls`.

## Task 6b — Filtros da diretoria sem perder foco (S)

Arquivos: `src/viewmodels/useDirectorViewModel.js` (`applyFilters` chama só `loadResponses(next)`; `loadAll` fica só na montagem/Recarregar) e `src/views/DirectorResponsesPage.jsx` (não substituir o formulário por `LoadingFallback` ao filtrar; `role="status"`/`role="alert"` em notice/erro).
Critério: digitar em "Perfil"/"Cidade" mantém foco e results atualizam sem piscar a página.
Verificação: build + verify:local.
Commit: `fix(a11y): keep director filters stable while typing`.

## Task 7 — Shell acessível (M)

Arquivos: `src/components/AppShell.jsx` (skip link para `<main id="conteudo" tabIndex={-1}>`, `aria-expanded`/`aria-controls` no botão do menu, backdrop como botão, `inert` na sidebar fechada, Escape para fechar e devolver foco, foco no `<main>` ao trocar de rota), `src/components/WhatsAppButton.jsx` (foco no CTA ao abrir, Escape fecha e devolve foco ao FAB), `src/views/LoginPage.jsx` (`role="status"` temporário ao preencher perfil demo; escolher um único padrão entre `aria-pressed` e rótulo dinâmico no toggle de senha), `src/views/DirectorUsersPage.jsx` e `DirectorAuditPage.jsx` (`scope="col"`, `<caption className="sr-only">`, cabeçalho "Ações"). Sem biblioteca nova.
Verificação: build + verify:local.
Commit: `fix(a11y): keyboard navigation in app shell`.

## Task 8 — Polimento visual e motion (S)

Arquivo: `src/styles/global.css` — unificar durações de microinteração para `var(--motion-fast) var(--ease)`; incluir `.consent-gate__option:hover` e `.vessel-card:hover .vessel-card__cover img` no bloco de `prefers-reduced-motion`; `:focus-visible` com `--shell-text` no sidebar/brand; escurecer tokens para contraste AA (`--danger-fg #a82424`, `--success-fg #0f6b4b`, `--warning-fg #8a5a00`, `--info-fg #0f666b`); elevar para ≥55% o texto do sidebar a 45/50% de opacidade; WhatsApp `#117a42`; ícone featured `#fff`; `.consent-gate__icon` com tokens de info; `line-height: 1.45` em `.alert`/`.director-answers`; `tabular-nums` em `.director-meta`/`.director-json`; `.table-wrap{overflow-x:auto}`. Manter `#102a43`, `--navy`, `--accent` e todas as classes verificadas.
Verificação: build + verify:local (CSS contém `skeleton`, `skeleton-pulse`, `inline-loader__spin`, `btn__label-busy`, `alert--error`, `demo-access`, `consent-gate`, `director-panel`, `#102a43`).
Commit: `fix(styles): unify motion and improve contrast`.

## Task 9 — Diretoria sem redirect silencioso (S)

Arquivos: `src/components/DirectorRoute.jsx` (substituir `<Navigate>` por `ErrorState` com "sem acesso" e link para `/login`), `src/views/LoginPage.jsx` (incluir `ADMIN` no destino pós-login, sem nova credencial e sem mudar regex de e-mail).
Verificação: build + verify:local (mantém 403 do backend e ausência de credencial pública).
Commit: `fix(ui): explain director access instead of silent redirect`.

## Task 10 — Baseline de testes do frontend (S)

Arquivos: `apps/frontend/package.json` (`"test": "node --test"`), novo `apps/frontend/test/*.test.js` para helpers puros (no máximo 2 arquivos), `.github/workflows/ci.yml` (step `npm test` no job do frontend).
Critério: zero dependência nova; nenhum `console.*` nos fontes; testes determinísticos.
Verificação: `npm.cmd test` no frontend + verify:local.
Commit: `test(frontend): add dependency-free node test baseline`.

## Ordem e fechamento

Tasks 1→2→3→4→5→6→6b→7→8→9→10, uma por subagente com revisão logo após. Ao final: build, backend test, verify:local, `git diff --check`, revisão ampla da branch e PR `feat/professional-refactor` → `develop`. `npm.cmd run verify:demo` somente após deploy.

## Status em 2026-12-01

Concluídas: 1, 2, 3, 5, 6, 6b, 7, 8, 9 e 10.

Task 4 não executada por decisão de recorte: `PreventiveMaintenancesPage`,
`ChecklistTemplatesPage`, `ChecklistExecutionsPage`, `MaintenanceDashboardPage` e
as páginas de histórico não têm `PageHeader` nem estilo BEM (usam `<p>` de erro e
`<main>` cru). Expor essas telas agora pioraria a percepção de acabamento; ficam
como débito de design para uma task própria, junto do roteiro de navegação.

Fora de escopo por exigirem task de segurança: replay de nonce da pesquisa,
rate limit em múltiplas instâncias e ADMIN promovendo DIRECTOR.

