import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import jwt from "jsonwebtoken";

import { createApp } from "../src/app.js";
import { JWT_AUDIENCE, JWT_ISSUER } from "../src/lib/jwtConfig.js";

process.env.JWT_SECRET ||= "test-secret-with-at-least-32-characters";

const users = {
  "user-1": { id: "user-1", partyId: "party-1", role: "USER", persona: "OWNER" },
  "user-2": { id: "user-2", partyId: "party-2", role: "USER", persona: "OWNER" },
  "user-admin": { id: "user-admin", partyId: "party-1", role: "ADMIN", persona: "OWNER" },
  "user-provider": {
    id: "user-provider",
    partyId: "party-provider",
    role: "USER",
    persona: "SERVICE_PROVIDER",
  },
};

const providers = {
  "party-provider": { partyId: "party-provider", name: "Carlos", persona: "SERVICE_PROVIDER" },
};

const vessels = {
  "ves-1": { id: "ves-1", name: "Mar Azul", ownerPartyId: "party-1" },
  "ves-2": { id: "ves-2", name: "Horizonte", ownerPartyId: "party-2" },
  "ves-3": { id: "ves-3", name: "Costa Azul", ownerPartyId: "party-provider" },
};

function buildMaintenances() {
  const record = (id, vesselId, status, providerPartyId) => ({
    id,
    vesselId,
    title: "Serviço",
    status,
    providerPartyId,
  });

  return [
    record("mnt-1", "ves-1", "COMPLETED", "party-provider"),
    record("mnt-2", "ves-2", "COMPLETED", "party-provider"),
    record("mnt-3", "ves-1", "Agendada", "party-provider"),
    record("mnt-4", "ves-1", "COMPLETED", null),
    record("mnt-5", "ves-3", "COMPLETED", "party-provider"),
    record("mnt-6", "ves-1", "COMPLETED", "party-provider"),
    record("mnt-7", "ves-1", "Agendada", "party-provider"),
    record("mnt-8", "ves-1", "Concluída", "party-provider"),
  ];
}

function buildReviews() {
  const existing = {
    authorPartyId: "party-2",
    providerPartyId: "party-provider",
    vesselId: "ves-1",
    rating: 4,
    comment: null,
    status: "PUBLISHED",
    createdAt: "2026-12-01T12:00:00.000Z",
  };

  return [
    { id: "rev-1", maintenanceId: "mnt-6", ...existing },
    { id: "rev-2", maintenanceId: "mnt-7", ...existing },
  ];
}

function createFakeDb({ createReview } = {}) {
  const maintenances = buildMaintenances();
  const reviews = buildReviews();

  return {
    user: {
      findUnique: async ({ where }) => {
        if (where.partyId) return providers[where.partyId] || null;

        return users[where.id] || null;
      },
    },
    membership: { findMany: async () => [] },
    vessel: {
      findUnique: async ({ where }) => vessels[where.id] || null,
      findFirst: async ({ where }) => {
        const vessel = vessels[where.id];

        if (!vessel) return null;

        const allowed = where?.ownerPartyId?.in;

        if (allowed && !allowed.includes(vessel.ownerPartyId)) return null;

        return vessel;
      },
    },
    maintenance: {
      findUnique: async ({ where }) => {
        const record = maintenances.find((item) => item.id === where.id);

        if (!record) return null;

        return {
          ...record,
          vessel: vessels[record.vesselId],
          review: reviews.find((review) => review.maintenanceId === record.id) || null,
        };
      },
    },
    review: {
      findUnique: async ({ where }) =>
        where.maintenanceId
          ? reviews.find((review) => review.maintenanceId === where.maintenanceId) || null
          : reviews.find((review) => review.id === where.id) || null,
      create: async ({ data }) => {
        if (createReview) return createReview(data, reviews);

        const review = { id: `rev-${reviews.length + 1}`, ...data };

        reviews.push(review);

        return review;
      },
    },
  };
}

function signToken(userId = "user-1") {
  const user = users[userId];

  return jwt.sign(
    {
      userId: user.id,
      partyId: user.partyId,
      role: user.role,
      persona: user.persona,
      jti: `reviews-${userId}`,
    },
    process.env.JWT_SECRET,
    { issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
  );
}

async function withServer(t, options) {
  const server = createServer(createApp({ prisma: createFakeDb(options) }));

  await new Promise((resolve) => server.listen(0, resolve));

  t.after(() => new Promise((resolve) => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

async function createReview(baseUrl, maintenanceId, { userId = "user-1", body } = {}) {
  const response = await fetch(`${baseUrl}/maintenances/${maintenanceId}/reviews`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${signToken(userId)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return { status: response.status, body: await response.json() };
}

test("review API rejeita nota fora de 1–5, fracionada e comentário acima de 1000", async (t) => {
  const baseUrl = await withServer(t);

  const cases = [
    { rating: 0 },
    { rating: 6 },
    { rating: 3.5 },
    { rating: 5, comment: "a".repeat(1001) },
  ];

  for (const body of cases) {
    const result = await createReview(baseUrl, "mnt-1", { body });

    assert.equal(result.status, 400, JSON.stringify(body));
  }
});

test("review API responde 404 para manutenção inexistente e fora do escopo", async (t) => {
  const baseUrl = await withServer(t);
  const body = { rating: 5 };

  const missing = await createReview(baseUrl, "mnt-404", { body });

  assert.equal(missing.status, 404);

  const outside = await createReview(baseUrl, "mnt-1", { userId: "user-2", body });

  assert.equal(outside.status, 404);
});

test("review API responde 403 para ADMIN dono de outra Party", async (t) => {
  const baseUrl = await withServer(t);

  const result = await createReview(baseUrl, "mnt-2", {
    userId: "user-admin",
    body: { rating: 5 },
  });

  assert.equal(result.status, 403);
});

test("review API exige OS concluída e com prestador", async (t) => {
  const baseUrl = await withServer(t);

  const scheduled = await createReview(baseUrl, "mnt-3", { body: { rating: 5 } });
  const withoutProvider = await createReview(baseUrl, "mnt-4", { body: { rating: 5 } });

  assert.equal(scheduled.status, 400);
  assert.equal(withoutProvider.status, 400);
});

test("review API recusa prestador avaliando a própria OS", async (t) => {
  const baseUrl = await withServer(t);

  const result = await createReview(baseUrl, "mnt-5", {
    userId: "user-provider",
    body: { rating: 5 },
  });

  assert.equal(result.status, 400);
});

test("review API responde 409 para OS já avaliada antes de validar status", async (t) => {
  const baseUrl = await withServer(t);

  const completed = await createReview(baseUrl, "mnt-6", { body: { rating: 5 } });
  const scheduled = await createReview(baseUrl, "mnt-7", { body: { rating: 5 } });

  assert.equal(completed.status, 409);
  assert.equal(scheduled.status, 409);
});

test("review API cria review PUBLICADA com autor e prestador vindos da OS", async (t) => {
  const baseUrl = await withServer(t);

  const result = await createReview(baseUrl, "mnt-1", {
    body: { rating: 5, comment: "  Excelente atendimento  " },
  });

  assert.equal(result.status, 201);
  assert.deepEqual(Object.keys(result.body).sort(), [
    "comment",
    "createdAt",
    "id",
    "rating",
    "status",
  ]);
  assert.equal(result.body.rating, 5);
  assert.equal(result.body.comment, "Excelente atendimento");
  assert.equal(result.body.status, "PUBLISHED");
  assert.match(result.body.createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
});

test("review API aceita o status legado Concluída", async (t) => {
  const baseUrl = await withServer(t);

  const result = await createReview(baseUrl, "mnt-8", { body: { rating: 4 } });

  assert.equal(result.status, 201);
  assert.equal(result.body.status, "PUBLISHED");
});

test("review API transforma violação de unicidade em 409", async (t) => {
  const baseUrl = await withServer(t, {
    createReview: async () => {
      const error = new Error("Unique constraint failed");

      error.code = "P2002";

      throw error;
    },
  });

  const result = await createReview(baseUrl, "mnt-1", { body: { rating: 5 } });

  assert.equal(result.status, 409);
});
