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
};

const providers = {
  "party-provider": {
    partyId: "party-provider",
    name: "Carlos",
    persona: "SERVICE_PROVIDER",
  },
};

function buildRecords() {
  return [
    {
      id: "mnt-1",
      vesselId: "ves-1",
      title: "Troca de óleo",
      description: "Revisão preventiva",
      type: "Preventiva",
      date: "2026-08-27",
      status: "Agendada",
      providerPartyId: null,
      providerParty: null,
      review: null,
    },
    {
      id: "mnt-2",
      vesselId: "ves-2",
      title: "Motor",
      description: "Revisão do motor",
      type: "Corretiva",
      date: "2026-09-27",
      status: "Concluída",
      providerPartyId: "party-provider",
      providerParty: { user: { name: "Carlos" } },
      review: { id: "rev-1", status: "PUBLISHED" },
    },
  ];
}

const vessels = {
  "ves-1": { id: "ves-1", name: "Mar Azul", ownerPartyId: "party-1" },
  "ves-2": { id: "ves-2", name: "Horizonte", ownerPartyId: "party-2" },
};

function createFakeDb() {
  const records = buildRecords();

  return {
    user: {
      findUnique: async ({ where }) => {
        if (where.id) return users[where.id] || null;

        return providers[where.partyId] || null;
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
      findMany: async ({ where } = {}) => {
        const allowed = where?.vessel?.ownerPartyId?.in;

        return records.filter((record) => {
          const vessel = vessels[record.vesselId];

          if (!vessel) return false;
          if (allowed && !allowed.includes(vessel.ownerPartyId)) return false;
          if (where?.vesselId && where.vesselId !== record.vesselId) return false;

          return true;
        });
      },
      findUnique: async ({ where }) => {
        const record = records.find((item) => item.id === where.id);

        if (!record) return null;

        return { ...record, vessel: vessels[record.vesselId] };
      },
      update: async ({ where, data }) => {
        const record = records.find((item) => item.id === where.id);

        if (!record) return null;

        Object.assign(record, data);

        if ("providerPartyId" in data) {
          const provider = providers[data.providerPartyId];

          record.providerParty = provider
            ? { user: { name: provider.name } }
            : null;
        }

        return record;
      },
      create: async ({ data }) => {
        const record = {
          id: `mnt-${records.length + 1}`,
          providerPartyId: null,
          providerParty: null,
          review: null,
          ...data,
        };

        if (data.providerPartyId && providers[data.providerPartyId]) {
          record.providerParty = { user: { name: providers[data.providerPartyId].name } };
        }

        records.push(record);

        return record;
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
      jti: `maintenance-${userId}`,
    },
    process.env.JWT_SECRET,
    { issuer: JWT_ISSUER, audience: JWT_AUDIENCE },
  );
}

async function withServer(t) {
  const server = createServer(createApp({ prisma: createFakeDb() }));

  await new Promise((resolve) => server.listen(0, resolve));

  t.after(() => new Promise((resolve) => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}

async function request(baseUrl, path, { method = "GET", userId = "user-1", body } = {}) {
  const headers = { Authorization: `Bearer ${signToken(userId)}` };

  if (body) headers["Content-Type"] = "application/json";

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  return { status: response.status, body: await response.json() };
}

test("maintenance PATCH atribui prestador e status e GET expõe providerName", async (t) => {
  const baseUrl = await withServer(t);
  const updated = await request(baseUrl, "/maintenances/mnt-1", {
    method: "PATCH",
    body: { status: "COMPLETED", providerPartyId: "party-provider" },
  });

  assert.equal(updated.status, 200);
  assert.equal(updated.body.status, "COMPLETED");
  assert.equal(updated.body.providerPartyId, "party-provider");

  const listed = await request(baseUrl, "/maintenances");

  assert.equal(listed.status, 200);

  const [record] = listed.body;

  assert.equal(record.id, "mnt-1");
  assert.equal(record.providerName, "Carlos");
  assert.equal(record.review, null);
  assert.equal("providerParty" in record, false);
});

test("maintenance PATCH mantém OS avaliada congelada e rejeita campos fora da whitelist", async (t) => {
  const baseUrl = await withServer(t);
  const status = await request(baseUrl, "/maintenances/mnt-2", {
    method: "PATCH",
    userId: "user-2",
    body: { status: "Agendada" },
  });
  const provider = await request(baseUrl, "/maintenances/mnt-2", {
    method: "PATCH",
    userId: "user-2",
    body: { providerPartyId: "party-provider" },
  });
  const title = await request(baseUrl, "/maintenances/mnt-2", {
    method: "PATCH",
    userId: "user-2",
    body: { title: "outro" },
  });

  assert.equal(status.status, 409);
  assert.equal(status.body.message, "Manutenção já avaliada");
  assert.equal(provider.status, 409);
  assert.equal(title.status, 400);
});

test("maintenance PATCH fora do escopo responde 404 e ADMIN sem posse responde 403", async (t) => {
  const baseUrl = await withServer(t);
  const outside = await request(baseUrl, "/maintenances/mnt-2", {
    method: "PATCH",
    body: { status: "COMPLETED" },
  });
  const admin = await request(baseUrl, "/maintenances/mnt-2", {
    method: "PATCH",
    userId: "user-admin",
    body: { status: "COMPLETED" },
  });

  assert.equal(outside.status, 404);
  assert.equal(admin.status, 403);
});

test("maintenance PATCH e POST validam o prestador informado", async (t) => {
  const baseUrl = await withServer(t);
  const invalidPatch = await request(baseUrl, "/maintenances/mnt-1", {
    method: "PATCH",
    body: { providerPartyId: "party-not-provider" },
  });

  assert.equal(invalidPatch.status, 400);
  assert.equal(invalidPatch.body.message, "Prestador inválido");

  const invalidCreate = await request(baseUrl, "/maintenances", {
    method: "POST",
    body: {
      vesselId: "ves-1",
      title: "Limpeza",
      description: "Limpeza da embarcação",
      type: "Preventiva",
      date: "2026-10-01",
      status: "Agendada",
      providerPartyId: "party-not-provider",
    },
  });

  assert.equal(invalidCreate.status, 400);

  const validCreate = await request(baseUrl, "/maintenances", {
    method: "POST",
    body: {
      vesselId: "ves-1",
      title: "Limpeza",
      description: "Limpeza da embarcação",
      type: "Preventiva",
      date: "2026-10-01",
      status: "Agendada",
      providerPartyId: "party-provider",
    },
  });

  assert.equal(validCreate.status, 201);
  assert.equal(validCreate.body.providerPartyId, "party-provider");
});
