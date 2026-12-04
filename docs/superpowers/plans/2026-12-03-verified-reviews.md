# Fatia 2 — Reputação verificada e mobile: plano de implementação

> **Para agentes:** use `superpowers:subagent-driven-development` (um implementador por task, revisão por diff) ou `superpowers:executing-plans`. Tasks com `- [ ]` são o progresso.

**Objetivo:** dono avalia OS concluída com prestador; prestador mostra só reputação real; diretoria modera com auditoria; interface usable a 360 px.

**Arquitetura:** Route → Controller → Service → Prisma no backend. Um helper de escopo em `accessScopeService.js` decide quem pode mover/avaliar a OS. Reviews e reports são tabelas novas; média é calculada na leitura, sem contador denormalizado. Frontend em MVVM: services puros (`apiFetch`) → viewmodels → componentes/páginas com CSS BEM existente.

**Tech stack:** Express 5, Prisma 7, PostgreSQL/Supabase, React 19 + Vite, `node --test`, `npm.cmd` no Windows.

**Spec aprovada:** `docs/superpowers/specs/2026-12-03-verified-reviews-design.md` (inclui as 7 decisões de fechamento).

## Global constraints

- Branch `feat/verified-reviews`, criada de `develop` (`1a85db4`); commits semânticos; promoção por PR, nunca merge direto em `main`.
- Sem Next.js, TypeScript, Tailwind, dependência nova, seed, backfill ou credencial versionada (`.env` fica fora do git).
- `DATABASE_URL` no runtime; `DIRECT_URL` só nos comandos do Prisma CLI. Migration em produção **autorizada**, mas executar apenas na Task 9 com as credenciais do usuário.
- Toda autorização usa `getAccessScope`/`canManageMaintenance`. Nunca confiar em `providerPartyId`, `authorPartyId` ou `status` vindos do cliente sem validar.
- Não alterar: lista mock `/service-providers`, selo "Demonstração", strings exigidas por `scripts/verify-demo.mjs` (`prov-carlos`, `marin-costa-azul`, `demo-access`, `consent-gate`, `director-panel`, `#102a43`), contagem de 157 checks, contagens de `verify:local` (21) e SEO/prerender.
- Nenhum número, autor ou comentário fabricado apresentado como dado real.
- Windows: `npm.cmd`, `Copy-Item`, `$env:VAR=...`; nunca `Set-Content` para UTF-8 (PowerShell 5.1 corrompe acentos) — use as ferramentas de escrita.

## Review focus

1. ADMIN não ganha bypass: se não é dono da embarcação, recebe `403` em PATCH e review (Task 3/4).
2. OS avaliada congela status e prestador: `409`, sem silently sobrescrever reputação (Task 3).
3. Média e contagem ignoram `HIDDEN`; review duplicada e denúncia duplicada devolvem `409` (Task 4/5).
4. Nenhum endpoint expõe e-mail/telefone do autor; autor é exibido como primeiro nome + inicial (Task 2).
5. Perfil mock continua mock; conta real mostra vazio honesto quando não há reviews (Task 7).

---

### Task 1: Schema e migration aditiva (sem banco)

**Files:**
- Modify: `apps/backend/prisma/schema.prisma`
- Create: `apps/backend/prisma/migrations/20261203000000_add_verified_reviews/migration.sql`

**Interfaces:**
- `Maintenance` ganha `providerPartyId String?`, `providerParty Party? @relation("MaintenanceProvider", ...)`, `review Review?` e `@@index([providerPartyId])`.
- `Review`: `id, authorPartyId, providerPartyId, vesselId, maintenanceId @unique, rating Int, comment String?, status String @default("PUBLISHED"), createdAt String`; relações `authorParty` ("ReviewAuthor"), `providerParty` ("ReviewProvider"), `vessel`, `maintenance` (`onDelete: Cascade`), `reports Report[]`; índices `[providerPartyId, status]` e `[authorPartyId]`.
- `Report`: `id, reviewId, reporterPartyId, reason, createdAt String, resolvedAt String?`; relação `review Review @relation(fields: [reviewId], references: [id], onDelete: Cascade)`; `@@unique([reviewId, reporterPartyId])` e `@@index([reviewId])`.
- Inversas: `Vessel.reviews Review[]`; `Party.providedMaintenances Maintenance[] @relation("MaintenanceProvider")`, `Party.reviewsWritten Review[] @relation("ReviewAuthor")`, `Party.reviewsReceived Review[] @relation("ReviewProvider")`.
- Convenção: `createdAt`/`resolvedAt` são `String` ISO, como `ResearchResponse` e `DirectorAction` (não `DateTime`).

- [ ] **Step 1: snapshot do schema atual fora do repo**

```powershell
Copy-Item apps/backend/prisma/schema.prisma "$env:TEMP\schema-before-reviews.prisma"
```

- [ ] **Step 2: editar o schema** exatamente como acima, mantendo os modelos existentes intactos.

- [ ] **Step 3: validar e gerar client** (o `prisma.config.ts` lê `DIRECT_URL`; use valores fictícios, nenhuma conexão é feita)

```powershell
$env:DATABASE_URL = "postgresql://u:p@localhost:5432/safeanchor"
$env:DIRECT_URL = "postgresql://u:p@localhost:5432/safeanchor"
npm.cmd run prisma:validate --prefix apps/backend
npm.cmd run prisma:generate --prefix apps/backend
```

- [ ] **Step 4: gerar o SQL da migration sem conectar ao banco**

```powershell
cd apps/backend
npx prisma migrate diff --from-schema-datamodel "$env:TEMP\schema-before-reviews.prisma" --to-schema-datamodel prisma/schema.prisma --script
```

Copie o SQL exibido para `migration.sql` com a ferramenta de escrita (não redirecione com `Set-Content`). O resultado deve conter apenas `ALTER TABLE "Maintenance" ADD COLUMN "providerPartyId" TEXT`, `CREATE INDEX`, duas `CREATE TABLE` com FKs/índices. Se aparecer `DROP`/`DELETE`/backfill, pare e corrija o diff.

- [ ] **Step 5: conferir o diff**

```powershell
git diff -- apps/backend/prisma
git status --short
```

Commit: `feat(db): add verified reviews schema and migration`.

---

### Task 2: Leitura de prestadores e reputação (backend)

**Files:**
- Create: `apps/backend/src/services/providerService.js`, `apps/backend/src/services/reviewService.js`, `apps/backend/src/controllers/providerController.js`, `apps/backend/src/routes/providerRoutes.js`, `apps/backend/test/providers.reviews.routes.test.js`
- Modify: `apps/backend/src/app.js` (`import providerRoutes` + `app.use("/providers", providerRoutes)` ao lado de `/maintenances`, depois de `requireAuth`).

**Interfaces:**
- `findServiceProvider(partyId, db = prisma)` → `db.user.findUnique({ where: { partyId }, select: { partyId: true, name: true, persona: true } })`, devolve o registro somente se `persona === "SERVICE_PROVIDER"`, senão `null`.
- `listServiceProviders(db = prisma)` → `[{ id, name }]` de `db.user.findMany({ where: { persona: "SERVICE_PROVIDER" }, select: { partyId: true, name: true }, orderBy: { name: "asc" } })`, mapeado para `{ id: partyId, name }`. **Nunca** incluir `email`.
- `displayAuthor(name)` (puro, exportado): primeiro token + primeira letra do segundo token + `.` (`"Carlos Silva"` → `"Carlos S."`); com um token só, devolve o próprio token; com nome vazio, `"Usuário"`.
- `getProviderReputation(partyId, viewerPartyId, db = prisma)` → `{ average: Number|null, count, reviews }`, onde `reviews` vem de `db.review.findMany({ where: { providerPartyId: partyId, status: "PUBLISHED" }, include: { authorParty: { select: { user: { select: { name: true } } } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] })` e cada item é exatamente `{ id, rating, comment, createdAt, authorLabel, isOwn }`. `isOwn = review.authorPartyId === viewerPartyId`. `average` é `Math.round((soma/count)*10)/10` e `null` quando `count === 0`.

- [ ] **Step 1: teste que falha** — `providers.reviews.routes.test.js`, padrão de `activity.routes.test.js`: `process.env.JWT_SECRET ||= "test-secret-with-at-least-32-characters"`, `jwt.sign` com `{ userId, partyId, role, persona, jti }`, `createServer(createApp({ prisma: createFakeDb() }))`, `fetch` com `Authorization: Bearer ...`. Fake db mínimo: `user.findUnique/findMany`, `membership.findMany`, `review.findMany`. Casos:
  - `GET /providers` → `200`, `[{ id: "party-provider", name: "Carlos" }]`; nenhuma chave `email` no JSON.
  - `GET /providers/party-provider/reviews` com uma review `PUBLISHED` (rating 5) e uma `HIDDEN` (rating 1) → `200`, `{ average: 5, count: 1, reviews: [{ id: "rev-1", rating: 5, comment: "...", createdAt: "...", authorLabel: "Ana S.", isOwn: false }] }`.
  - Mesmo endpoint com o token do autor → `isOwn: true`.
  - Sem reviews publicadas → `{ average: null, count: 0, reviews: [] }`.
  - Sem token → `401` (coberto pelo `requireAuth`, não precisa duplicar).
- [ ] **Step 2: rodar e ver falhar**

```powershell
npm.cmd test --prefix apps/backend -- --test-name-pattern="providers|reviews"
```

- [ ] **Step 3: implementar** services, controller (`dbFor(request)` / `request.user.partyId`) e rotas. `GET /providers/:partyId/reviews` não precisa existir o prestador para devolver lista vazia — evita vazar existência de conta; a UI trata id desconhecido como estado vazio.
- [ ] **Step 4: rodar o arquivo e a suíte**

```powershell
npm.cmd test --prefix apps/backend
```

Commit: `feat(api): expose verified provider reputation`.

---

### Task 3: Atribuir prestador na OS e congelar OS avaliada (backend)

**Files:**
- Modify: `apps/backend/src/services/accessScopeService.js`, `apps/backend/src/services/vesselService.js`, `apps/backend/src/services/maintenanceService.js`, `apps/backend/src/controllers/maintenanceController.js`, `apps/backend/src/routes/maintenanceRoutes.js`, `apps/backend/test/maintenance.provider.test.js`
- Reusa: `findServiceProvider` de `apps/backend/src/services/providerService.js`.

**Interfaces:**
- Ajuste pré-voo em `vesselService.js`: `getVesselById(scope, id, db = prisma)` (hoje só aceita 2 argumentos) para que os testes com fake db não chamem o Prisma real.
- `canManageMaintenance(scope, vessel)` em `accessScopeService.js`: `scope.isAdmin ? vessel.ownerPartyId === scope.partyId : scope.partyIds.includes(vessel.ownerPartyId)`. Aceita `ownerPartyId` nulo como `false`.
- `toMaintenanceView(record)` (puro, exportado de `maintenanceService.js`): `{ ...campos atuais, providerPartyId: record.providerPartyId || null, providerName: record.providerParty?.user?.name || null, review: record.review ? { id: record.review.id, status: record.review.status } : null }`, sem expor o objeto de relação inteiro.
- `createMaintenance(scope, data, db = prisma)` e `getMaintenances/getMaintenanceById/getMaintenancesByVesselId` passam a aceitar `db` e incluir `review`/`providerParty` no `findMany`; `create` grava `providerPartyId` quando informado.
- `updateMaintenance(scope, id, patch, db)` → `{ status: "ok"|"not-found"|"forbidden"|"reviewed"|"invalid-provider", maintenance? }`:
  1. `db.maintenance.findUnique({ where: { id }, include: { vessel: true, review: true } })`; sem registro → `not-found`;
  2. `getVesselById(scope, maintenance.vesselId, db)` nulo (fora do escopo) → `not-found` (`404`, como as rotas de embarcação); `canManageMaintenance(scope, maintenance.vessel)` falso (ADMIN sem posse) → `forbidden`;
  3. `maintenance.review && ("status" in patch || "providerPartyId" in patch)` → `reviewed`;
  4. `patch.providerPartyId` e `findServiceProvider` nulo → `invalid-provider`;
  5. `db.maintenance.update({ where: { id }, data: patch })` → `ok`.
- `PATCH /maintenances/:id` (`authorizeRoles("USER","MANAGER","ADMIN")`) aceita `status` e/ou `providerPartyId`; body vazio/inválido → `400`; mapeia status para `404/403/409("Manutenção já avaliada")/400("Prestador inválido")/200`.
- `POST /maintenances` aceita `providerPartyId` opcional validado pelo mesmo helper; inválido → `400`. `GET /maintenances` e `GET /vessels/:id/maintenances` usam `toMaintenanceView`.

- [ ] **Step 1: teste que falha** — `maintenance.provider.test.js`: mesmo padrão de fake db; registros `mnt-1` (vessel `ves-1`, dono `party-1`, sem review) e `mnt-2` (vessel `ves-2`, dono `party-2`, com review). Casos:
  - `PATCH /maintenances/mnt-1` com `{ status: "COMPLETED", providerPartyId: "party-provider" }` → `200`, status e prestador gravados; `GET /maintenances` devolve `providerName: "Carlos"` e `review: null`.
  - `PATCH /maintenances/mnt-2` (já avaliada) com `{ status: "Agendada" }` → `409`; com `{ providerPartyId: "party-provider" }` → `409`; com `{ title: "outro" }` → `400`.
  - `PATCH` em `ves-2` com usuário `party-1` → `404` (fora do escopo); com token ADMIN (`party-1`) → `403` (sem posse).
  - `PATCH` com `providerPartyId: "party-not-provider"` → `400`.
  - `POST /maintenances` com `providerPartyId` inválido → `400`; válido → `201` com o campo gravado.
- [ ] **Step 2: rodar e ver falhar** (`npm.cmd test --prefix apps/backend -- --test-name-pattern="maintenance"`).
- [ ] **Step 3: implementar** helper de escopo, service, controller e rota; manter whitelist de campos do POST.
- [ ] **Step 4: suíte completa** (`npm.cmd test --prefix apps/backend`).

Commit: `feat(api): assign providers and freeze reviewed maintenance`.

---

### Task 4: Escrita de review verificada (backend)

**Files:**
- Create: `apps/backend/src/controllers/reviewController.js`, `apps/backend/test/reviews.routes.test.js`
- Modify: `apps/backend/src/services/reviewService.js`, `apps/backend/src/routes/maintenanceRoutes.js`
- Reusa: `canManageMaintenance` (Task 3), `findServiceProvider` (Task 2).

**Interfaces:**
- `COMPLETED_STATUSES = ["COMPLETED", "Concluída"]` exportado de `reviewService.js`.
- `parseReviewInput(body)` → `{ rating: NumberInteger, comment: String|null }` ou lança erro com `error.status = 400` (padrão de `invalid()` em `directorService.js`); rating inteiro 1–5; comentário opcional, trim, até 1000 chars.
- `createMaintenanceReview(scope, maintenanceId, body, db = prisma)` → `{ status, review? }` com `status` em `"not-found"|"forbidden"|"not-completed"|"no-provider"|"invalid-input"|"duplicate"|"self-provider"|"ok"`; ordem das checagens: registro → `getVesselById(scope, maintenance.vesselId, db)` (nulo → `not-found`) → `canManageMaintenance` (falso → `forbidden`) → duplicata → status → prestador → prestador diferente do autor → input → criação. Usa `authorPartyId: scope.partyId`, `providerPartyId: maintenance.providerPartyId`, `vesselId: maintenance.vesselId`, `maintenanceId`, `status: "PUBLISHED"`, `createdAt: new Date().toISOString()`. Tratar violação de `@unique` do Prisma como `duplicate` (`P2002`) para fechar race condition.
- `POST /maintenances/:id/reviews` (`USER`, `MANAGER`, `ADMIN`) → `201` com `{ id, rating, comment, status, createdAt }`; erros: `404/403/400/409` conforme acima.

- [ ] **Step 1: teste que falha** — `reviews.routes.test.js`, fake db com `vessel.findFirst`, `maintenance.findUnique({ include: { vessel: true, review: true } })`, `review.findUnique/create`, `user.findUnique`, `membership.findMany`. Casos: rating `0`, `6`, `3.5` e comment com 1001 chars → `400`; manutenção inexistente → `404`; fora de escopo (`party-2`) → `404`; ADMIN dono de outra Party → `403`; status `Agendada` → `400`; sem `providerPartyId` → `400`; prestador igual ao autor → `400`; review já existente → `409`; happy path → `201` com `status: "PUBLISHED"`.
- [ ] **Step 2: rodar e ver falhar.**
- [ ] **Step 3: implementar** service + controller + rota.
- [ ] **Step 4: suíte completa.**

Commit: `feat(api): create verified maintenance reviews`.

---

### Task 5: Denúncia e moderação na diretoria (backend)

**Files:**
- Create: `apps/backend/src/services/reportService.js`, `apps/backend/src/controllers/reportController.js`, `apps/backend/src/routes/reportRoutes.js`, `apps/backend/test/reports.moderation.routes.test.js`
- Modify: `apps/backend/src/services/directorService.js`, `apps/backend/src/controllers/directorController.js`, `apps/backend/src/routes/directorRoutes.js`, `apps/backend/src/app.js` (`app.use("/reviews", reportRoutes)`).

**Interfaces:**
- `createReport({ reviewId, reporterPartyId, reason }, db = prisma)` → `{ status: "not-found"|"self"|"duplicate"|"invalid-input"|"ok", report? }`. `reason` trim 1–500; review inexistente → `not-found`; `reporterPartyId` igual a `authorPartyId` ou `providerPartyId` → `self`; chamada `db.report.findUnique({ where: { reviewId_reporterPartyId: { reviewId, reporterPartyId } } })` → `duplicate`. P2002 também vira `duplicate`.
- `POST /reviews/:id/reports` (`USER`, `MANAGER`, `ADMIN`) → `201` com `{ id, reviewId, reason, createdAt, resolvedAt: null }`; `400/403/404/409` nos demais casos.
- `listReviews(query, db = prisma)` em `directorService.js`: `db.review.findMany({ where: status ? { status } : {}, include: { reports: true, authorParty: { select: { user: { select: { name: true } } } }, providerParty: { select: { user: { select: { name: true } } } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 })` mapeado para `{ id, rating, comment, status, createdAt, authorLabel, providerName, reports: [{ id, reason, reporterPartyId, createdAt, resolvedAt }] }`. Usa `displayAuthor` de `reviewService.js`. Filtro `status` aceito: `PUBLISHED`/`HIDDEN`; inválido é ignorado (como em `buildResponseFilter`).
- `updateReview({ id, status }, actorId, db = prisma)`: `null` se inexistente; lança `invalid("Status inválido.")` para fora de `PUBLISHED`/`HIDDEN`; `db.review.update({ where: { id }, data: { status } })`; se `HIDDEN`, `db.report.updateMany({ where: { reviewId: id, resolvedAt: null }, data: { resolvedAt: new Date().toISOString() } })`; grava `DirectorAction` com `targetType: "REVIEW"`, `action: "UPDATE_REVIEW"`, `details: { before: { status: anterior }, after: { status: novo } }`, `createdAt` ISO. Republicar mantém `resolvedAt` e o histórico.
- `GET /director/reviews` e `PATCH /director/reviews/:id` em `directorRoutes.js` (já protegido por `authorizeRoles("DIRECTOR","ADMIN")`).

- [ ] **Step 1: teste que falha** — `reports.moderation.routes.test.js`: fake db com `review.findUnique/findMany/update`, `report.findUnique/create/updateMany`, `directorAction.create`, `user.findUnique` (role `DIRECTOR` para o ator, `USER` para demais), `membership.findMany`. Casos:
  - denúncia sem motivo/ >500 chars → `400`; review inexistente → `404`; autor denunciando própria review → `403`; prestador denunciando review sobre si → `403`; segunda denúncia do mesmo ator → `409`; happy path → `201`.
  - `GET /director/reviews?status=HIDDEN` devolve só ocultas, com `authorLabel` e `reports`, sem `email`.
  - `PATCH /director/reviews/rev-1` com `{ status: "HIDDEN" }` → `200`, `updateMany` chamado com `resolvedAt`, `DirectorAction` com `before`/`after`; com status inválido → `400`; id inexistente → `404`; usuário `USER` → `403`.
  - `PATCH` com `{ status: "PUBLISHED" }` não apaga `resolvedAt` existente.
- [ ] **Step 2: rodar e ver falhar.**
- [ ] **Step 3: implementar** services, controllers e rotas.
- [ ] **Step 4: suíte completa.**

Commit: `feat(api): report reviews and moderate with audit`.

---

### Task 6: Services, viewmodels e regras puras no frontend

**Files:**
- Modify: `apps/frontend/src/services/providerService.js`, `apps/frontend/src/services/maintenanceService.js`, `apps/frontend/src/services/directorService.js`
- Create: `apps/frontend/src/services/reviewService.js`, `apps/frontend/src/services/maintenanceReviewRules.js`, `apps/frontend/src/viewmodels/useMaintenanceListViewModel.js`, `apps/frontend/src/viewmodels/useCreateReviewViewModel.js`, `apps/frontend/src/viewmodels/useProviderReviewsViewModel.js`, `apps/frontend/src/viewmodels/useDirectorReviewsViewModel.js`, `apps/frontend/test/review-rules.test.js`
- Modify: `apps/frontend/src/viewmodels/useCreateMaintenanceViewModel.js`

**Interfaces:**
- `getAccountProviders()` → `apiFetch("/providers")`; manter `getProviders`/`filterProviders` mock intactos.
- `reviewService`: `getProviderReviews(partyId)` → `apiFetch('/providers/${encodeURIComponent(partyId)}/reviews')`; `submitReview(maintenanceId, { rating, comment })` → POST; `submitReport(reviewId, reason)` → POST.
- `maintenanceService`: `patchMaintenance(id, payload)` → `apiFetch('/maintenances/${id}', { method: "PATCH", body: JSON.stringify(payload) })`; `toMaintenance` preserva `providerPartyId`, `providerName`, `review`; exportar `completedStatuses` se ainda não estiver exportado.
- `maintenanceReviewRules.js` (puro): `canReviewMaintenance(item)` = status concluído && `providerPartyId` && `!item.review`; `canCompleteMaintenance(item)` = !concluído && !cancelado && !item.review; `reviewSummary(reviews)` = `{ average: number|null, count }` com média de 1 casa arredondada; `canReportReview(review, viewerPartyId, providerPartyId)` = `!review.isOwn && viewerPartyId !== providerPartyId`.
- `directorService`: `getDirectorReviews(filters)` e `updateDirectorReview(id, status)` no padrão existente (`queryString`, `encodeURIComponent`).
- Viewmodels seguem o padrão atual (useState/useCallback/useEffect, `error`, `isLoading`/`saving`):
  - `useCreateMaintenanceViewModel`: busca `getFleetVessels()` e `getAccountProviders()`; expõe `providers`, `providerPartyId`, `setProviderPartyId`; envia o campo no POST somente quando preenchido.
  - `useMaintenanceListViewModel`: carrega `getUpcomingMaintenance()`/`getMaintenanceHistory()`; expõe `upcoming`, `history`, `isLoading`, `error`, `complete(id)` (PATCH `status: "COMPLETED"` + recarrega), `refresh()`.
  - `useCreateReviewViewModel(maintenanceId)`: carrega `getMaintenanceById`, valida rating 1–5 localmente, expõe `rating`, `setRating`, `comment`, `setComment`, `submit()`, `error`, `isLoading`, `success`, `item`.
  - `useProviderReviewsViewModel(partyId)`: carrega reputação e providers (para nome); expõe `data`, `providerName`, `error`, `isLoading`, `report(reviewId, reason)`, `notice`.
  - `useDirectorReviewsViewModel`: carrega `getDirectorReviews(filters)`, expõe `reviews`, `filters`, `applyFilters`, `setStatus(id, status)`, `saving`, `error`, `notice`, `refresh`.

- [ ] **Step 1: teste que falha** — `test/review-rules.test.js`: `canReviewMaintenance` true só para `COMPLETED` com prestador e sem review; `canCompleteMaintenance` false para `COMPLETED`/`CANCELLED`/avaliada; `reviewSummary([])` → `{ average: null, count: 0 }`; `reviewSummary([{ rating: 5 }, { rating: 4 }, { rating: 4 }])` → `{ average: 4.3, count: 3 }`; `canReportReview` false para autor e prestador.
- [ ] **Step 2: rodar e ver falhar**

```powershell
npm.cmd test --prefix apps/frontend -- --test-name-pattern="review"
```

- [ ] **Step 3: implementar** services, regras puras e viewmodels. Sem `console.*`; sem `localStorage`.
- [ ] **Step 4: suíte frontend** (`npm.cmd test --prefix apps/frontend`).

Commit: `feat(ui): add review services, viewmodels and rules`.

---

### Task 7: Telas de review, perfil real e diretoria

**Files:**
- Modify: `apps/frontend/src/components/MaintenanceForm.jsx`, `apps/frontend/src/views/MaintenancePage.jsx`, `apps/frontend/src/views/ProviderDashboardPage.jsx`, `apps/frontend/src/router/AppRouter.jsx`, `apps/frontend/src/components/AppShell.jsx`
- Create: `apps/frontend/src/views/CreateReviewPage.jsx`, `apps/frontend/src/views/ProviderReputationPage.jsx`, `apps/frontend/src/views/DirectorReviewsPage.jsx`

**Interfaces/rotas:**
- `/maintenance/:id/review` (protegida) → `CreateReviewPage`.
- `/providers/:partyId` (protegida) → `ProviderReputationPage`.
- `/director/reviews` (guard `DirectorRoute`) → `DirectorReviewsPage`; item "Avaliações" no menu da diretoria em `AppShell.jsx`.
- `MaintenanceForm`: select `id="mnt-provider"` com `viewModel.providers`, opção "Sem prestador" (value `""`), `aria-label`/`label` "Prestador responsável".
- `MaintenancePage`: usa `useMaintenanceListViewModel()`; em aberto, botão "Concluir" quando `canCompleteMaintenance`; no histórico, "Avaliar" (Link) quando `canReviewMaintenance` e "Ver prestador" (Link `/providers/${providerPartyId}`) quando houver prestador. Botões com `type="button"` e classes `btn btn--ghost`/`btn btn--primary`; não mudar textos das seções nem classes exigidas.
- `CreateReviewPage`: `PageHeader`, `BackLink` para `/maintenance`, `role="radiogroup"` com 5 botões `aria-pressed` (nota 1–5), `textarea` de comentário, `ErrorState`/alerta de erro, mensagem de sucesso e navigate para `/maintenance`. Se `!canReviewMaintenance(item)`, mostrar estado honesto ("Esta manutenção ainda não pode ser avaliada") sem formulário.
- `ProviderReputationPage`: nome via `providerName`; se `count === 0`, mostrar `Rating` com 0 e "Ainda não há avaliações verificadas"; listar reviews com `Avatar`/`Rating`/`post`, `authorLabel`, data formatada; botão "Denunciar" só quando `canReportReview(review, user.partyId, partyId)`, com textarea de motivo e confirmação. Sem e-mail/telefone.
- `ProviderDashboardPage`: substituir `StatCard` "Avaliação média" (`provider.rating`, `provider.reviewsCount`) e a seção "Avaliações recebidas" (`provider.reviews`) pelos dados de `useProviderReviewsViewModel(user.partyId)`, com vazio honesto; manter banner de demonstração, solicitações mock e cards de oportunidades. A action principal passa a ser "Ver perfil verificado" → `/providers/${user.partyId}`; manter um link secundário para o perfil mock.
- `DirectorReviewsPage`: espelha `DirectorResponsesPage` (filtro `select` PUBLISHED/HIDDEN, lista com `.director-panel`/`.director-list`, detalhe com nota/autor/comentário/motivos das denúncias, botão "Esconder"/"Publicar"). Sem `console.*`.
- `AppShell`: adicionar item "Avaliações" na seção Diretoria; na persona `SERVICE_PROVIDER`, apontar "Perfil verificado" para `/providers/${user.partyId}` sem remover o link da página mock.

- [ ] **Step 1: implementar** as telas e rotas acima (sem teste de componente JSX — o repo não tem essa infra; a verificação é build + inspeção).
- [ ] **Step 2: build e verificações locais**

```powershell
npm.cmd run build --prefix apps/frontend
npm.cmd run verify:local
npm.cmd test --prefix apps/frontend
npm.cmd test --prefix apps/backend
```

- [ ] **Step 3: conferir strings e rotas sensíveis**

`verify-demo.mjs` só roda contra a produção (`node scripts/verify-demo.mjs`, sem flags). Aqui apenas inspecione o script e garanta que nenhuma string/rota exigida foi removida (`prov-carlos`, `marin-costa-azul`, `demo-access`, `consent-gate`, `director-panel`, `#102a43`); confira o diff com `git diff --stat`.

Commit: `feat(ui): verified review flow and moderation screens`.

---

### Task 8: Mobile polish (360 px)

**Files:**
- Modify: `apps/frontend/src/styles/global.css` e, se necessário, markup das páginas da Task 7.

**Interfaces/critérios:**
- Alvos de toque ≥ 44 px para novos botões de nota, "Concluir", "Avaliar", "Denunciar" e links de prestador; reutilizar `.btn`, `.field`, `.subnav__item` (hoje `padding: 7px 13px` — ajustar só no breakpoint).
- `.mnt` em telas estreitas já vira `grid-template-columns: auto 1fr` (`global.css:2180`); garantir que a coluna de ações não provoque overflow e que títulos longos quebram (`min-width: 0; overflow-wrap: anywhere`).
- `.director-split`, `.grid--3`, `.grid--4`, `.table-wrap`, `.mnt__meta`, `.form-actions` e `.subnav` sem scroll horizontal em 360 px.
- Sem biblioteca nova; apenas regras BEM existentes e um breakpoint adicional se o atual (620/640 px) não cobrir.

- [ ] **Step 1: auditar** as classes acima no CSS e o markup das telas novas; listar os pontos que quebram antes de editar.
- [ ] **Step 2: corrigir** o mínimo necessário.
- [ ] **Step 3: verificar** build + `verify:local`; se o browser estiver disponível, abrir a build local a 360 px e conferir `/login`, `/maintenance`, `/maintenance/:id/review`, `/providers/:partyId`, `/director/reviews` (usar as contas demo; diretoria não tem credencial pública — verificar por CSS/navegação, sem login).

Commit: `fix(ui): 360px review and moderation layout`.

---

### Task 9: Documentação, migration em produção, PR, deploy e verify:demo

**Files:**
- Modify: `README.md` (tarefas para iniciantes + estado da Fatia 2), `AGENTS.md`, `docs/demo-apresentacao.md` (roteiro da review), `docs/security-hardening.md` (se citar tabelas/rotas novas).
- Não modificar `apps/frontend/src/seo/pageMeta.js` (novas rotas são protegidas e caem no `noindex` do fallback).

- [ ] **Step 1: documentar** o fluxo: dono escolhe prestador na OS → conclui → avalia → prestador vê média real → diretoria modera; números fabricados removidos da conta real.
- [ ] **Step 2: validar localmente** tudo de uma vez:

```powershell
npm.cmd test --prefix apps/backend
npm.cmd test --prefix apps/frontend
npm.cmd run build --prefix apps/frontend
npm.cmd run verify:local
```

Registrar contagens: backend (45 + novos), frontend (11 + novos), `verify:local` 21/21.

- [ ] **Step 3: pedir ao usuário** `apps/backend/.env` com `DATABASE_URL` e `DIRECT_URL` (ou que aplique a migration). Nunca versionar, nunca logar, nunca rodar seed.
- [ ] **Step 4: aplicar a migration em produção**

```powershell
$env:DATABASE_URL = "<runtime url fornecida>"
$env:DIRECT_URL = "<direct url fornecida>"
cd apps/backend
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
```

Confirmar `20261203000000_add_verified_reviews` como applied. Se falhar, parar: a migration é aditiva, mas não prosseguir com deploy sem confirmar.

- [ ] **Step 5: PR e promoção**

```powershell
git push -u origin feat/verified-reviews
gh pr create --base develop --title "feat: verified reviews and mobile polish" --body "Fatia 2: reviews por OS concluída, denúncia, moderação, perfil real e 360px."
```

Aguardar CI verde; merge por PR em `develop`. Depois abrir PR `develop` → `main`, aguardar CI (Pages + Vercel) e merge por PR.

- [ ] **Step 6: verificar produção**

```powershell
node scripts/verify-demo.mjs
```

Esperado: **157/157**. Conferir também `https://safeanchor-monorepo.vercel.app/health` e a SPA em `https://luis-botelho.github.io/safeanchor-monorepo/`. Registrar a evidência no ledger `C:\Users\JLV\AppData\Local\Temp\opencode\sdd-remake-activity\progress.md`.

Commit final/documentação: `docs: finish verified reviews rollout`.

---

## Definition of done

- Reviews reais gravadas, uma por OS, só em OS concluída com prestador; dono por escopo; ADMIN sem bypass.
- Média/contagem do prestador vêm do banco e ignoram `HIDDEN`; conta real sem nota fabricada.
- Denúncia duplicada `409`; diretoria esconde/publica com `DirectorAction` e `resolvedAt` nas denúncias.
- Lista mock `/service-providers` e o selo "Demonstração" intactos; nenhuma string do `verify-demo` removida.
- Backend/frontend tests verdes, `verify:local` 21/21, build OK, migration applied, `verify-demo` 157/157 em produção.
