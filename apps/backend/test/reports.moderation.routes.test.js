import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import jwt from "jsonwebtoken";

import { createApp } from "../src/app.js";
import { JWT_AUDIENCE, JWT_ISSUER } from "../src/lib/jwtConfig.js";

process.env.JWT_SECRET ||= "test-secret-with-at-least-32-characters";

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const users = {
  "user-director": {
    id: "user-director",
    partyId: "party-director",
    role: "DIRECTOR",
    persona: "OWNER",
  },
  "user-author": { id: "user-author", partyId: "party-author", role: "USER", persona: "OWNER" },
  "user-provider": {
    id: "user-provider",
    partyId: "party-provider",
    role: "USER",
    persona: "SERVICE_PROVIDER",
  },
  "user-other": { id: "user-other", partyId: "party-other", role: "USER", persona: "OWNER" },
};

function buildReviews() {
  return [
    {
      id: "rev-1",
      authorPartyId: "party-author",
      providerPartyId: "party-provider",
      vesselId: "ves-1",
      maintenanceId: "mnt-1",
      rating: 5,
      comment: "Ótimo atendimento",
      status: "PUBLISHED",
      createdAt: "2026-12-02T12:00:00.000Z",
      authorName: "Ana Souza",
      providerName: "Carlos Pereira",
    },
    {
      id: "rev-hidden",
      authorPartyId: "party-author",
      providerPartyId: "party-provider",
      vesselId: "ves-1",
      maintenanceId: "mnt-2",
      rating: 2,
      comment: null,
      status: "HIDDEN",
      createdAt: "2026-12-01T12:00:00.000Z",
      authorName: "Bruno Lima",
      providerName: "Carlos Pereira",
    },
  ];
}

function buildReports() {
  return [
    {
      id: "report-hidden",
      reviewId: "rev-hidden",
      reporterPartyId: "party-other",
      reason: "Denúncia antiga",
      createdAt: "2026-11-30T12:00:00.000Z",
      resolvedAt: "2026-12-01T12:00:00.000Z",
    },
    {
      id: "report-rev-1",
      reviewId: "rev-1",
      reporterPartyId: "party-outsider",
      reason: "Denúncia em aberto",
      createdAt: "2026-12-02T13:00:00.000Z",
      resolvedAt: null,
    },
  ];
}

function createFakeDb({ reports, onReportCreate } = {}) {
  const stateReviews = buildReviews();
  const stateReports = reports || buildReports();
  const actions = [];
  const reportUpdates = [];

  const withRelations = (review, include = {}) => ({
    id: review.id,
    authorPartyId: review.authorPartyId,
    providerPartyId: review.providerPartyId,
    rating: review.rating,
    comment: review.comment,
    status: review.status,
    createdAt: review.createdAt,
    ...(include.authorParty
      ? { authorParty: { user: { name: review.authorName } } }
      : {}),
    ...(include.providerParty
      ? { providerParty: { user: { name: review.providerName } } }
      : {}),
    ...(include.reports
      ? { reports: stateReports.filter((report) => report.reviewId === review.id) }
      : {}),
  });

  const db = {
    user: {
      findUnique: async ({ where }) =>
        where.id ? users[where.id] || null : null,
    },
    membership: { findMany: async () => [] },
    review: {
      findUnique: async ({ where }) => {
        const review = stateReviews.find((item) => item.id === where.id);

        return review ? { ...review } : null;
      },
      findMany: async ({ where = {}, include, orderBy, take }) => {
        const filtered = stateReviews.filter(
          (review) => !where.status || review.status === where.status,
        );
        const sorted = filtered.sort((left, right) => {
          const byDate = right.createdAt.localeCompare(left.createdAt);
          const byId = right.id.localeCompare(left.id);

          return byDate || byId;
        });

        assert.deepEqual(orderBy, [{ createdAt: "desc" }, { id: "desc" }]);
        assert.equal(take, 100);

        return sorted.slice(0, take).map((review) => withRelations(review, include));
      },
      update: async ({ where, data }) => {
        const review = stateReviews.find((item) => item.id === where.id);

        Object.assign(review, data);

        return withRelations(review);
      },
    },
    report: {
      findUnique: async ({ where }) => {
        const key = where.reviewId_reporterPartyId;

        return (
          stateReports.find(
            (report) =>
              report.reviewId === key.reviewId &&
              report.reporterPartyId === key.reporterPartyId,
          ) || null
        );
      },
      create: async ({ data }) => {
        if (onReportCreate) return onReportCreate(data);

        const report = { id: `report-${stateReports.length + 1}`, ...data };

        stateReports.push(report);

        return report;
      },
      updateMany: async ({ where, data }) => {
        reportUpdates.push({ where, data });

        const matching = stateReports.filter(
          (report) =>
            report.reviewId === where.reviewId &&
            report.resolvedAt === where.resolvedAt,
        );

        matching.forEach((report) => Object.assign(report, data));

        return { count: matching.length };
      },
    },
    directorAction: {
      create: async ({ data }) => {
        actions.push(data);

        return data;
      },
    },
  };

  return { db, actions, reportUpdates, stateReports };
}

function signToken(userId) {
  const user = users[userId];

  return jwt.sign(
    {
      userId: user.id,
      partyId: user.partyId,
      role: user.role,
      persona: user.persona,
      jti: `reports-${userId}`,
    },
    process.env.JWT_SECRET,
    { issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
  );
}

async function withServer(t, options = {}) {
  const context = createFakeDb(options);
  const server = createServer(createApp({ prisma: context.db }));

  await new Promise((resolve) => server.listen(0, resolve));

  t.after(() => new Promise((resolve) => server.close(resolve)));

  return { baseUrl: `http://127.0.0.1:${server.address().port}`, ...context };
}

function postReport(baseUrl, reviewId, { userId = "user-other", body } = {}) {
  return fetch(`${baseUrl}/reviews/${reviewId}/reports`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${signToken(userId)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function directorRequest(baseUrl, path, { method = "GET", body } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${signToken("user-director")}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

test("denúncia valida motivo, review, autor e prestador", async (t) => {
  const { baseUrl } = await withServer(t);
  const reason = "Motivo válido";

  const cases = [
    { reviewId: "rev-1", body: {}, expected: 400 },
    { reviewId: "rev-1", body: { reason: "   " }, expected: 400 },
    { reviewId: "rev-1", body: { reason: "a".repeat(501) }, expected: 400 },
    { reviewId: "rev-404", body: { reason }, expected: 404 },
    { reviewId: "rev-1", userId: "user-author", body: { reason }, expected: 403 },
    { reviewId: "rev-1", userId: "user-provider", body: { reason }, expected: 403 },
  ];

  for (const item of cases) {
    const response = await postReport(baseUrl, item.reviewId, item);

    assert.equal(response.status, item.expected, JSON.stringify(item.body));
  }

  const boundary = await postReport(baseUrl, "rev-1", {
    body: { reason: "a".repeat(500) },
  });

  assert.equal(boundary.status, 201);
});

test("denúncia responde 409 para duplicata e violação de unicidade", async (t) => {
  const duplicateResponse = await postReport(
    (
      await withServer(t, {
        reports: [
          {
            id: "report-duplicate",
            reviewId: "rev-1",
            reporterPartyId: "party-other",
            reason: "Já denunciada",
            createdAt: "2026-12-02T13:00:00.000Z",
            resolvedAt: null,
          },
        ],
      })
    ).baseUrl,
    "rev-1",
    { body: { reason: "Outra denúncia" } },
  );

  assert.equal(duplicateResponse.status, 409);

  const uniqueResponse = await postReport(
    (
      await withServer(t, {
        onReportCreate: async () => {
          const error = new Error("Unique constraint failed");

          error.code = "P2002";
          throw error;
        },
      })
    ).baseUrl,
    "rev-1",
    { body: { reason: "Corrida de denúncias" } },
  );

  assert.equal(uniqueResponse.status, 409);
});

test("denúncia cria registro em aberto com motivo normalizado", async (t) => {
  const { baseUrl, stateReports } = await withServer(t);

  const response = await postReport(baseUrl, "rev-1", {
    body: { reason: "  Conteúdo ofensivo  " },
  });

  assert.equal(response.status, 201);

  const report = await response.json();

  assert.deepEqual(Object.keys(report).sort(), [
    "createdAt",
    "id",
    "reason",
    "resolvedAt",
    "reviewId",
  ]);
  assert.equal(report.reviewId, "rev-1");
  assert.equal(report.reason, "Conteúdo ofensivo");
  assert.equal(report.resolvedAt, null);
  assert.match(report.createdAt, ISO);
  assert.equal(
    stateReports.find((item) => item.id === report.id).reporterPartyId,
    "party-other",
  );
});

test("diretoria lista reviews por status com autor abreviado e sem e-mail", async (t) => {
  const { baseUrl } = await withServer(t);

  const hiddenResponse = await directorRequest(baseUrl, "/director/reviews?status=HIDDEN");
  const hidden = await hiddenResponse.json();

  assert.equal(hiddenResponse.status, 200);
  assert.equal(hidden.length, 1);
  assert.deepEqual(Object.keys(hidden[0]).sort(), [
    "authorLabel",
    "comment",
    "createdAt",
    "id",
    "providerName",
    "rating",
    "reports",
    "status",
  ]);
  assert.equal(hidden[0].id, "rev-hidden");
  assert.equal(hidden[0].authorLabel, "Bruno L.");
  assert.equal(hidden[0].providerName, "Carlos Pereira");
  assert.equal(hidden[0].reports.length, 1);
  assert.deepEqual(Object.keys(hidden[0].reports[0]).sort(), [
    "createdAt",
    "id",
    "reason",
    "reporterPartyId",
    "resolvedAt",
  ]);

  const allResponse = await directorRequest(baseUrl, "/director/reviews?status=INVALID");
  const all = await allResponse.json();

  assert.equal(allResponse.status, 200);
  assert.deepEqual(
    all.map((review) => review.id),
    ["rev-1", "rev-hidden"],
  );
});

test("diretoria oculta review, resolve denúncias e registra auditoria", async (t) => {
  const { baseUrl, actions, reportUpdates, stateReports } = await withServer(t);

  const response = await directorRequest(baseUrl, "/director/reviews/rev-1", {
    method: "PATCH",
    body: { status: "HIDDEN" },
  });

  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "HIDDEN");

  assert.equal(reportUpdates.length, 1);
  assert.deepEqual(reportUpdates[0].where, { reviewId: "rev-1", resolvedAt: null });
  assert.match(reportUpdates[0].data.resolvedAt, ISO);
  assert.equal(
    stateReports.find((report) => report.id === "report-rev-1").resolvedAt,
    reportUpdates[0].data.resolvedAt,
  );

  assert.equal(actions.length, 1);
  assert.equal(actions[0].targetType, "REVIEW");
  assert.equal(actions[0].targetId, "rev-1");
  assert.equal(actions[0].action, "UPDATE_REVIEW");
  assert.deepEqual(actions[0].details, {
    before: { status: "PUBLISHED" },
    after: { status: "HIDDEN" },
  });
  assert.match(actions[0].createdAt, ISO);
});

test("diretoria rejeita status inválido, review inexistente e usuário sem papel", async (t) => {
  const { baseUrl, actions, reportUpdates } = await withServer(t);

  const invalid = await directorRequest(baseUrl, "/director/reviews/rev-1", {
    method: "PATCH",
    body: { status: "DELETED" },
  });
  const missing = await directorRequest(baseUrl, "/director/reviews/rev-404", {
    method: "PATCH",
    body: { status: "HIDDEN" },
  });
  const forbidden = await fetch(`${baseUrl}/director/reviews/rev-1`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${signToken("user-other")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "HIDDEN" }),
  });

  assert.equal(invalid.status, 400);
  assert.equal(missing.status, 404);
  assert.equal(forbidden.status, 403);
  assert.equal(actions.length, 0);
  assert.equal(reportUpdates.length, 0);
});

test("diretoria republica review sem apagar denúncia resolvida", async (t) => {
  const { baseUrl, reportUpdates, stateReports } = await withServer(t);
  const resolvedAt = stateReports.find((report) => report.id === "report-hidden").resolvedAt;

  const response = await directorRequest(baseUrl, "/director/reviews/rev-hidden", {
    method: "PATCH",
    body: { status: "PUBLISHED" },
  });

  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "PUBLISHED");
  assert.equal(reportUpdates.length, 0);
  assert.equal(
    stateReports.find((report) => report.id === "report-hidden").resolvedAt,
    resolvedAt,
  );
});
