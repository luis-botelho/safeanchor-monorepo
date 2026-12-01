# Fatia 1 — Linha do tempo real (activity timeline) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o feed mock do dashboard por uma linha do tempo derivada de manutenções, inspeções e documentos reais, com endpoint por embarcação.

**Architecture:** Um service de backend agrega `Maintenance`, `Inspection` e `Document` já filtrados por `Party` (`accessScopeService`), normaliza em eventos e ordena por data. O frontend consome via `apiFetch`, formata para exibição em um módulo puro testável e renderiza com um componente único usado no dashboard e no detalhe da embarcação.

**Tech Stack:** Express 5, Prisma 7, React 19 + Vite, BEM/CSS existente, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-01-remake-social-design.md` (Fatia 1)

## Global Constraints

- Sem Next.js, TypeScript, Tailwind ou dependência nova.
- Sem migration, sem schema novo, sem tocar em dados de produção.
- Backend segue Route → Controller → Service → Prisma.
- Autorização sempre por `getAccessScope` / `buildVesselLinkedScopeFilter`; nunca confiar em id vindo do cliente sem checar escopo.
- Frontend sem `console.*` e sem `localStorage` de token (verify-local quebra).
- Não remover strings/classes exigidas por `scripts/verify-demo.mjs` (`prov-carlos`, `marin-costa-azul`, `demo-access`, `consent-gate`, `director-panel`, `#102a43`, etc.).
- Nenhum conteúdo inventado apresentado como real: sem ator/nota fabricados.
- Windows: `npm.cmd`.
- Commits semânticos na branch `feat/real-usage-remake`.

## Review Focus

1. Registro sem data (`date: ""`, `validFrom` ausente) não pode quebrar a agregação nem a ordenação — coberto no teste da Task 1.
2. Vazamento entre Parties: usuário comum só vê eventos de embarcações do próprio escopo — teste da Task 1.
3. Embarcação de outra Party responde `404`, não lista vazia — teste da Task 1.
4. Data com hora (`2026-12-10T10:00:00.000Z`) é exibida sem deslocamento de fuso — teste da Task 2.
5. Linha do tempo vazia mostra estado honesto, sem eventos de exemplo — verificação manual na Task 5 (o projeto não tem infra de teste de componente JSX).

---

### Task 1: API de atividade (`GET /activity` e `GET /vessels/:id/activity`)

**Files:**
- Create: `apps/backend/src/services/activityService.js`
- Create: `apps/backend/src/controllers/activityController.js`
- Create: `apps/backend/src/routes/activityRoutes.js`
- Create: `apps/backend/test/activity.routes.test.js`
- Modify: `apps/backend/src/app.js` (import + `app.use("/activity", activityRoutes)` depois de `/inspections`)
- Modify: `apps/backend/src/routes/vesselRoutes.js` (rota `/:id/activity`)

**Interfaces:**
- Produces: `getActivity(scope, { vesselId = null, limit = 20, db = prisma }) => Promise<ActivityEvent[]>`
- Produces: `listActivity(request, response)`, `listVesselActivity(request, response)` (controllers)
- Produces: evento com exatamente `{ id, type, title, occurredAt, status, actor, vesselId, vesselName, expiresAt, link }`
  - `type`: `"maintenance" | "inspection" | "document"`
  - `id` prefixado: `"maintenance:<id>"`, `"inspection:<id>"`, `"document:<id>"`
  - `status`/`actor`/`expiresAt` podem ser `null`
  - `link`: `"/maintenance"`, `"/inspections/<id>"`, `"/documents"`

- [ ] **Step 1: Write the failing test**

Crie `apps/backend/test/activity.routes.test.js` (mesmo padrão de `documents.inspections.routes.test.js`: `createApp({ prisma: createFakeDb() })` + `fetch`):

```js
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import jwt from "jsonwebtoken";

import { createApp } from "../src/app.js";
import { JWT_AUDIENCE, JWT_ISSUER } from "../src/lib/jwtConfig.js";

process.env.JWT_SECRET ||= "test-secret-with-at-least-32-characters";

function signToken(role = "ADMIN") {
  return jwt.sign(
    { userId: "user-1", partyId: "party-1", role, persona: "OWNER", jti: "activity-jti" },
    process.env.JWT_SECRET,
    { issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
  );
}

const maintenanceRecords = [
  { id: "mnt-1", vesselId: "ves-1", title: "Troca de óleo", type: "Preventiva", date: "2026-08-27", status: "Concluída" },
  { id: "mnt-2", vesselId: "ves-2", title: "Motor", type: "Corretiva", date: "", status: "Agendada" },
];

const inspectionRecords = [
  {
    id: "insp-1",
    vesselId: "ves-1",
    type: "safety",
    status: "COMPLETED",
    scheduledAt: "2026-11-20T10:00:00.000Z",
    completedAt: "2026-11-21T18:00:00.000Z",
    inspector: "Carlos",
  },
];

const documentRecords = [
  { id: "doc-1", vesselId: "ves-1", name: "Seguro", validFrom: "27/07/2026", expiresAt: "2027-01-01" },
];

const vessels = {
  "ves-1": { id: "ves-1", name: "Mar Azul", ownerPartyId: "party-1" },
  "ves-2": { id: "ves-2", name: "Horizonte", ownerPartyId: "party-2" },
};

function scopedRecords(records, where) {
  const allowed = where?.vessel?.ownerPartyId?.in;

  return records.flatMap((record) => {
    const vessel = vessels[record.vesselId];

    if (!vessel) return [];
    if (allowed && !allowed.includes(vessel.ownerPartyId)) return [];
    if (where?.vesselId && where.vesselId !== record.vesselId) return [];

    return [{ ...record, vessel: { id: vessel.id, name: vessel.name } }];
  });
}

function createFakeDb(role = "ADMIN") {
  const collection = (records) => ({
    findMany: async ({ where }) => scopedRecords(records, where),
  });

  return {
    user: {
      findUnique: async () => ({ id: "user-1", partyId: "party-1", role, persona: "OWNER" }),
    },
    membership: { findMany: async () => [] },
    vessel: {
      findFirst: async ({ where }) =>
        vessels[where.id] && vessels[where.id].ownerPartyId === "party-1"
          ? vessels[where.id]
          : null,
    },
    maintenance: collection(maintenanceRecords),
    inspection: collection(inspectionRecords),
    document: collection(documentRecords),
  };
}

function startServer(app) {
  const server = createServer(app);

  return new Promise((resolve) => {
    server.listen(0, () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

test("activity API merge, ordena e expõe ator quando existe", async (t) => {
  const { server, baseUrl } = await startServer(createApp({ prisma: createFakeDb() }));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await fetch(`${baseUrl}/activity`, {
    headers: { Authorization: `Bearer ${signToken()}` },
  });

  assert.equal(response.status, 200);

  const events = await response.json();

  assert.deepEqual(
    events.map((event) => event.id),
    ["inspection:insp-1", "maintenance:mnt-1", "document:doc-1", "maintenance:mnt-2"],
  );

  assert.deepEqual(events[0], {
    id: "inspection:insp-1",
    type: "inspection",
    title: "Inspeção de segurança",
    occurredAt: "2026-11-21T18:00:00.000Z",
    status: "COMPLETED",
    actor: "Carlos",
    vesselId: "ves-1",
    vesselName: "Mar Azul",
    expiresAt: null,
    link: "/inspections/insp-1",
  });

  assert.equal(events[2].expiresAt, "2027-01-01");
  assert.equal(events[3].occurredAt, "");
});

test("activity API por embarcação filtra e responde 404 fora do escopo", async (t) => {
  const { server, baseUrl } = await startServer(createApp({ prisma: createFakeDb() }));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const headers = { Authorization: `Bearer ${signToken()}` };

  const byVessel = await fetch(`${baseUrl}/vessels/ves-1/activity`, { headers });
  const events = await byVessel.json();

  assert.equal(byVessel.status, 200);
  assert.equal(events.length, 3);
  assert.ok(events.every((event) => event.vesselId === "ves-1"));

  const missing = await fetch(`${baseUrl}/vessels/ves-404/activity`, { headers });

  assert.equal(missing.status, 404);
});

test("activity API isola por Party e limita o resultado", async (t) => {
  const { server, baseUrl } = await startServer(
    createApp({ prisma: createFakeDb("USER") }),
  );
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const headers = { Authorization: `Bearer ${signToken("USER")}` };

  const response = await fetch(`${baseUrl}/activity`, { headers });
  const events = await response.json();

  assert.equal(response.status, 200);
  assert.equal(events.length, 3);
  assert.ok(events.every((event) => event.vesselId === "ves-1"));

  const limited = await fetch(`${baseUrl}/activity?limit=1`, { headers });

  assert.equal((await limited.json()).length, 1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test --prefix apps/backend` (ou `node --test test/activity.routes.test.js` dentro de `apps/backend`)
Expected: FAIL — `/activity` responde 404 "Not found".

- [ ] **Step 3: Implement `activityService.js`**

```js
import prisma from "../lib/prisma.js";
import { buildVesselLinkedScopeFilter } from "./accessScopeService.js";

export function toSortKey(value) {
  const text = String(value || "");
  const brazilian = text.match(/^(\d{2})\/(\d{2})\/(\d{4})/);

  if (brazilian) return `${brazilian[3]}-${brazilian[2]}-${brazilian[1]}`;

  return text.slice(0, 10);
}

export function toActivityEvents({ maintenances, inspections, documents }) { /* mapeia os três arrays para o formato do contrato */ }

export async function getActivity(scope, { vesselId = null, limit = 20, db = prisma } = {}) { /* 3 findMany em paralelo com buildVesselLinkedScopeFilter(scope) + include vessel, ordena por toSortKey(occurredAt) desc, clampa limit entre 1 e 50 */ }
```

Regras de mapeamento (fixas):
- manutenção: `title = record.title`, `occurredAt = record.date`, `status = record.status`, `actor = null`, `expiresAt = null`, `link = "/maintenance"`.
- inspeção: `title = record.type === "safety" ? "Inspeção de segurança" : "Inspeção"`, `occurredAt = record.completedAt || record.scheduledAt`, `status = record.status`, `actor = record.inspector`, `expiresAt = null`, `link = "/inspections/" + record.id`.
- documento: `title = record.name`, `occurredAt = record.validFrom`, `status = null`, `actor = null`, `expiresAt = record.expiresAt`, `link = "/documents"`.
- `vesselId = record.vesselId`, `vesselName = record.vessel?.name || ""`.
- `limit` não numérico ou inválido usa 20; resultado final é `slice(0, limit)`.

As três consultas usam `where: { ...buildVesselLinkedScopeFilter(scope), ...(vesselId ? { vesselId } : {}) }` e `include: { vessel: { select: { id: true, name: true } } }`.

- [ ] **Step 4: Implement controller e rotas**

`activityController.js`: `listActivity` lê `request.query.limit`, chama `getActivity(scope, { limit })` com `request.app.locals.prisma` e responde `200` com o array. `listVesselActivity` chama `getVesselById(scope, request.params.id)`; se `null`, responde `404 { message: "Vessel not found" }`; senão `getActivity(scope, { vesselId, limit })`.

Rode o teste de novo e ajuste até passar.

Run: `npm.cmd test --prefix apps/backend`
Expected: PASS nos 3 testes novos, sem regressão nos existentes.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/services/activityService.js apps/backend/src/controllers/activityController.js apps/backend/src/routes/activityRoutes.js apps/backend/src/app.js apps/backend/src/routes/vesselRoutes.js apps/backend/test/activity.routes.test.js
git commit -m "feat(api): add derived activity timeline endpoints"
```

---

### Task 2: Dashboard lendo a linha do tempo real

**Files:**
- Create: `apps/frontend/src/services/activityFormat.js`
- Create: `apps/frontend/src/services/activityService.js`
- Create: `apps/frontend/src/components/ActivityList.jsx`
- Create: `apps/frontend/test/activity-format.test.js`
- Modify: `apps/frontend/src/services/dashboardService.js`
- Modify: `apps/frontend/src/views/DashboardPage.jsx`
- Delete: `apps/frontend/src/mock/activity.js`

**Interfaces:**
- Consumes: `GET /activity` com o evento da Task 1.
- Produces: `formatActivityDate(value) => string` e `buildActivityItem(row) => { ...row, subtitle, time, meta }`
- Produces: `getActivity() => Promise<DisplayItem[]>`
- Produces: `<ActivityList items emptyLabel />`

- [ ] **Step 1: Write the failing test**

Crie `apps/frontend/test/activity-format.test.js`:

```js
import assert from "node:assert/strict";
import test from "node:test";

import { buildActivityItem, formatActivityDate } from "../src/services/activityFormat.js";

test("formata datas sem deslocar fuso", () => {
  assert.equal(formatActivityDate("2026-08-27"), "27/08/2026");
  assert.equal(formatActivityDate("2026-12-10T10:00:00.000Z"), "10/12/2026, 10:00");
  assert.equal(formatActivityDate("27/07/2026"), "27/07/2026");
  assert.equal(formatActivityDate(""), "");
});

test("monta item de exibição por tipo de evento", () => {
  const maintenance = buildActivityItem({
    id: "maintenance:m1",
    type: "maintenance",
    title: "Troca de óleo",
    occurredAt: "2026-08-27",
    status: "Concluída",
    vesselName: "Mar Azul",
  });

  assert.equal(maintenance.subtitle, "Mar Azul · Concluída");
  assert.equal(maintenance.time, "27/08/2026");
  assert.deepEqual(maintenance.meta, { label: "Manutenção", tone: "warning", icon: "wrench" });

  const inspection = buildActivityItem({
    id: "inspection:i1",
    type: "inspection",
    title: "Inspeção de segurança",
    occurredAt: "2026-11-21T18:00:00.000Z",
    actor: "Carlos",
    vesselName: "Mar Azul",
  });

  assert.equal(inspection.subtitle, "Mar Azul · Carlos");

  const document = buildActivityItem({
    id: "document:d1",
    type: "document",
    title: "Seguro",
    occurredAt: "2026-07-27",
    expiresAt: "2027-01-01",
    vesselName: "Mar Azul",
  });

  assert.equal(document.subtitle, "Mar Azul · vence 01/01/2027");
});

test("tipo desconhecido não quebra a renderização", () => {
  const item = buildActivityItem({
    id: "x:1",
    type: "unknown",
    title: "Evento",
    occurredAt: "2026-01-02",
    vesselName: "",
  });

  assert.deepEqual(item.meta, { label: "Atividade", tone: "neutral", icon: "doc" });
  assert.equal(item.subtitle, "");
  assert.equal(item.time, "02/01/2026");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test --prefix apps/frontend`
Expected: FAIL — módulo `activityFormat.js` não existe.

- [ ] **Step 3: Implement `activityFormat.js`**

Assinaturas e valores fixos:

```js
export const ACTIVITY_META = {
  maintenance: { label: "Manutenção", tone: "warning", icon: "wrench" },
  inspection: { label: "Inspeção", tone: "info", icon: "check" },
  document: { label: "Documento", tone: "info", icon: "doc" },
};

export function formatActivityDate(value) { /* "" se vazio; dd/mm/aaaa; "dd/mm/aaaa, HH:MM" quando houver "T"; aceita dd/mm/aaaa de entrada */ }

export function buildActivityItem(row) { /* subtitle = [vesselName, detail].filter(Boolean).join(" · ") */ }
```

Detalhe por tipo em `buildActivityItem`:
- `maintenance`: `row.status`
- `inspection`: `row.actor || "Inspeção"`
- `document`: `row.expiresAt ? "vence " + formatActivityDate(row.expiresAt) : ""`
- desconhecido: `""`

`meta` = `ACTIVITY_META[row.type] || { label: "Atividade", tone: "neutral", icon: "doc" }`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm.cmd test --prefix apps/frontend`
Expected: PASS.

- [ ] **Step 5: Implement serviço, componente e troca no dashboard**

`activityService.js`:

```js
import { apiFetch } from "./api";
import { buildActivityItem } from "./activityFormat";

export async function getActivity() {
  const rows = await apiFetch("/activity");

  return rows.map(buildActivityItem);
}

export async function getVesselActivity(vesselId) {
  const rows = await apiFetch(`/vessels/${encodeURIComponent(vesselId)}/activity`);

  return rows.map(buildActivityItem);
}
```

`components/ActivityList.jsx`: recebe `{ items = [], emptyLabel = "Nenhuma atividade registrada ainda." }`; se `items.length === 0` devolve `<p className="page-header__subtitle">{emptyLabel}</p>`; senão renderiza o mesmo markup atual do dashboard (`div.activity` > `span.activity__icon activity__icon--${item.meta.tone}` + `Icon name={item.meta.icon}` + `p.activity__title` + `p.activity__subtitle` + `span.activity__time`).

`dashboardService.js`: remover `import { activities, activityMeta } from "../mock/activity";`; importar `getActivity`; no `Promise.all` adicionar `getActivity()` como quinto item (`const [loadedVessels, upcoming, allDocuments, inspections, activity] = ...`); remover o `activityFeed` e retornar `recentActivity: activity.slice(0, 5)`.

`DashboardPage.jsx`: importar `ActivityList`; substituir o `{data.recentActivity.map(...)}` por `<ActivityList items={data.recentActivity} emptyLabel="Nenhuma atividade registrada ainda. Registre uma manutenção ou inspeção." />`.

Apagar `apps/frontend/src/mock/activity.js`.

- [ ] **Step 6: Build e verify**

Run: `npm.cmd run build --prefix apps/frontend` e `npm.cmd run verify:local`
Expected: build OK e 21/21 checks.

- [ ] **Step 7: Commit**

```bash
git add apps/frontend/src/services/activityFormat.js apps/frontend/src/services/activityService.js apps/frontend/src/components/ActivityList.jsx apps/frontend/test/activity-format.test.js apps/frontend/src/services/dashboardService.js apps/frontend/src/views/DashboardPage.jsx
git rm apps/frontend/src/mock/activity.js
git commit -m "feat(ui): drive dashboard activity from real records"
```

---

### Task 3: Atividade no detalhe da embarcação

**Files:**
- Modify: `apps/frontend/src/views/VesselDetailPage.jsx`

**Interfaces:**
- Consumes: `getVesselActivity` (Task 2) e `ActivityList` (Task 2).

- [ ] **Step 1: Adicionar estado e carga**

Em `VesselDetailPage.jsx`: `const [activity, setActivity] = useState([]);`; importar `getVesselActivity` e `ActivityList`; no `Promise.all` do `load`, incluir `getVesselActivity(id)` como terceiro item; `setActivity(activityItems)`.

- [ ] **Step 2: Renderizar a seção**

Depois do bloco `grid grid--2` (linha 224), adicionar:

```jsx
<section className="card card--padding" style={{ marginTop: 18 }}>
  <div className="section-title">
    <h2>Atividade</h2>
  </div>
  <ActivityList
    items={activity}
    emptyLabel="Nenhuma atividade registrada para esta embarcação."
  />
</section>
```

- [ ] **Step 3: Verificar**

Run: `npm.cmd run build --prefix apps/frontend`
Expected: build OK.

- [ ] **Step 4: Commit**

```bash
git add apps/frontend/src/views/VesselDetailPage.jsx
git commit -m "feat(ui): show activity timeline on vessel detail"
```

---

### Task 4: Honestidade no perfil do prestador

**Files:**
- Modify: `apps/frontend/src/views/ProviderProfilePage.jsx`

- [ ] **Step 1: Rotular o perfil mock**

Depois do parágrafo da bio (`<p className="page-header__subtitle" ...>{provider.bio}</p>`, linha 68-70), adicionar:

```jsx
<p className="page-header__subtitle" style={{ margin: "6px 0 0" }}>
  Perfil de demonstração: avaliações e histórico são ilustrativos, sem serviço
  verificado.
</p>
```

- [ ] **Step 2: Verificar que a string exigida pelo verify continua no bundle**

Run: `npm.cmd run build --prefix apps/frontend` e `Select-String -Path apps/frontend/dist/assets/*.js -Pattern "prov-carlos"`
Expected: build OK e `prov-carlos` presente.

- [ ] **Step 3: Commit**

```bash
git add apps/frontend/src/views/ProviderProfilePage.jsx
git commit -m "feat(ui): label provider profile as demonstration data"
```

---

### Task 5: Validação final da fatia

- [ ] **Step 1: Testes de backend**

Run: `npm.cmd test --prefix apps/backend`
Expected: todos passam (37 anteriores + 3 novos; integrações continuam puladas).

- [ ] **Step 2: Testes e build de frontend**

Run: `npm.cmd test --prefix apps/frontend` e `npm.cmd run build --prefix apps/frontend`
Expected: PASS e build OK.

- [ ] **Step 3: Verificação local**

Run: `npm.cmd run verify:local`
Expected: `21/21`.

- [ ] **Step 4: Conferência visual (servidor local `http://localhost:5173`)**

Com a conta `demo@safeanchor.app` / `demo123`:
- Dashboard: "Atividade recente" mostra eventos reais com nome da embarcação, data e ícone; nenhum item do feed mock antigo ("Checklist concluído — Costa Norte" etc.).
- Detalhe de uma embarcação: seção "Atividade" com os eventos daquele barco.
- Prestador: perfil mostra o aviso de demonstração.

- [ ] **Step 5: Nota sobre verify:demo**

`npm.cmd run verify:demo` só roda contra produção e não é executado nesta fatia; nenhuma string/rota exigida foi removida (checado na Task 2 e Task 4).

---

## Fora desta fatia

- `Review`/`Report` (Fatia 2): exige autorização de migration.
- Remover comunidade/marketplace mock: ficam rotulados como demonstração.
- Ator em `Maintenance`/`Document`: hoje não existe coluna; a linha do tempo mostra ator apenas quando a inspeção o registra.
- Mobile: fatia posterior.
