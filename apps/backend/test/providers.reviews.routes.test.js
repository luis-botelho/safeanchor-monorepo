import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import jwt from "jsonwebtoken";

import { createApp } from "../src/app.js";
import { JWT_AUDIENCE, JWT_ISSUER } from "../src/lib/jwtConfig.js";
import { displayAuthor, findServiceProvider } from "../src/services/providerService.js";

process.env.JWT_SECRET ||= "test-secret-with-at-least-32-characters";

const users = {
  "user-owner": { id: "user-owner", partyId: "party-owner", role: "USER", persona: "OWNER" },
  "user-author": { id: "user-author", partyId: "party-author", role: "USER", persona: "OWNER" },
};

const providers = [
  {
    partyId: "party-provider",
    name: "Carlos Silva",
    persona: "SERVICE_PROVIDER",
    email: "carlos@example.com",
  },
];

const reviews = [
  {
    id: "rev-1",
    authorPartyId: "party-author",
    providerPartyId: "party-provider",
    rating: 5,
    comment: "Excelente atendimento",
    status: "PUBLISHED",
    createdAt: "2026-12-01T12:00:00.000Z",
    authorParty: { user: { name: "Ana Souza" } },
  },
  {
    id: "rev-2",
    authorPartyId: "party-author",
    providerPartyId: "party-provider",
    rating: 1,
    comment: "Oculta",
    status: "HIDDEN",
    createdAt: "2026-12-02T12:00:00.000Z",
    authorParty: { user: { name: "Bruno Lima" } },
  },
];

function signToken(userId = "user-owner") {
  const user = users[userId];

  return jwt.sign(
    {
      userId: user.id,
      partyId: user.partyId,
      role: user.role,
      persona: user.persona,
      jti: `providers-${userId}`,
    },
    process.env.JWT_SECRET,
    { issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
  );
}

function createFakeDb() {
  return {
    user: {
      findUnique: async ({ where }) => {
        if (where.id) return users[where.id] || null;

        return providers.find((provider) => provider.partyId === where.partyId) || null;
      },
      findMany: async ({ where }) =>
        providers.filter((provider) => provider.persona === where.persona),
    },
    membership: { findMany: async () => [] },
    review: {
      findMany: async ({ where }) =>
        reviews
          .filter(
            (review) =>
              review.providerPartyId === where.providerPartyId &&
              review.status === where.status,
          )
          .sort((a, b) => {
            if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;

            return a.id < b.id ? 1 : -1;
          }),
    },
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

async function withServer(t) {
  const { server, baseUrl } = await startServer(createApp({ prisma: createFakeDb() }));

  t.after(() => new Promise((resolve) => server.close(resolve)));

  return baseUrl;
}

test("providers API lista prestadores sem expor e-mail", async (t) => {
  const baseUrl = await withServer(t);

  const response = await fetch(`${baseUrl}/providers`, {
    headers: { Authorization: `Bearer ${signToken()}` },
  });
  const text = await response.text();

  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(text), [{ id: "party-provider", name: "Carlos Silva" }]);
  assert.equal(text.includes("email"), false);
  assert.equal(text.includes("carlos@example.com"), false);
});

test("provider reviews API calcula reputação apenas com reviews publicadas", async (t) => {
  const baseUrl = await withServer(t);

  const response = await fetch(`${baseUrl}/providers/party-provider/reviews`, {
    headers: { Authorization: `Bearer ${signToken()}` },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    average: 5,
    count: 1,
    reviews: [
      {
        id: "rev-1",
        rating: 5,
        comment: "Excelente atendimento",
        createdAt: "2026-12-01T12:00:00.000Z",
        authorLabel: "Ana S.",
        isOwn: false,
      },
    ],
  });
});

test("provider reviews API marca a review do próprio autor", async (t) => {
  const baseUrl = await withServer(t);

  const response = await fetch(`${baseUrl}/providers/party-provider/reviews`, {
    headers: { Authorization: `Bearer ${signToken("user-author")}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.reviews[0].isOwn, true);
});

test("provider reviews API devolve estado vazio para prestador desconhecido", async (t) => {
  const baseUrl = await withServer(t);

  const response = await fetch(`${baseUrl}/providers/party-unknown/reviews`, {
    headers: { Authorization: `Bearer ${signToken()}` },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { average: null, count: 0, reviews: [] });
});

test("displayAuthor usa primeiro nome e inicial do segundo", () => {
  assert.equal(displayAuthor("Carlos Silva"), "Carlos S.");
  assert.equal(displayAuthor("Carlos"), "Carlos");
  assert.equal(displayAuthor(""), "Usuário");
});

test("findServiceProvider só devolve conta com persona de prestador", async () => {
  const db = {
    user: {
      findUnique: async ({ where }) =>
        where.partyId === "party-provider"
          ? { partyId: "party-provider", name: "Carlos", persona: "SERVICE_PROVIDER" }
          : { partyId: "party-owner", name: "Dono", persona: "OWNER" },
    },
  };

  assert.deepEqual(await findServiceProvider("party-provider", db), {
    partyId: "party-provider",
    name: "Carlos",
    persona: "SERVICE_PROVIDER",
  });
  assert.equal(await findServiceProvider("party-owner", db), null);
});
