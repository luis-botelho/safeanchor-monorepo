import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import jwt from "jsonwebtoken";

import { createApp } from "../src/app.js";
import { JWT_AUDIENCE, JWT_ISSUER } from "../src/lib/jwtConfig.js";
import { getActivity } from "../src/services/activityService.js";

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
      findFirst: async ({ where }) => {
        const vessel = vessels[where.id];

        if (!vessel) return null;

        const allowed = where?.ownerPartyId?.in;

        if (allowed && !allowed.includes(vessel.ownerPartyId)) return null;

        return vessel;
      },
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

test("activity API por embarcação nega embarcação de outra Party", async (t) => {
  const { server, baseUrl } = await startServer(
    createApp({ prisma: createFakeDb("USER") }),
  );
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const headers = { Authorization: `Bearer ${signToken("USER")}` };

  const otherParty = await fetch(`${baseUrl}/vessels/ves-2/activity`, { headers });

  assert.equal(otherParty.status, 404);

  const ownVessel = await fetch(`${baseUrl}/vessels/ves-1/activity`, { headers });

  assert.equal(ownVessel.status, 200);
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

test("activity sem data devolve occurredAt vazio e mantém empates estáveis", async () => {
  const vessel = { id: "ves-1", name: "Mar Azul" };
  const db = {
    maintenance: {
      findMany: async () => [
        { id: "mnt-a", vesselId: "ves-1", title: "A", date: "2026-08-27", status: "Pendente", vessel },
        { id: "mnt-b", vesselId: "ves-1", title: "B", date: "2026-08-27", status: "Pendente", vessel },
        { id: "mnt-c", vesselId: "ves-1", title: "C", date: "", status: "Pendente", vessel },
      ],
    },
    inspection: {
      findMany: async () => [
        { id: "insp-sem-data", vesselId: "ves-1", type: "safety", status: "SCHEDULED", inspector: "Carlos", vessel },
      ],
    },
    document: { findMany: async () => [] },
  };

  const events = await getActivity({ isAdmin: true }, { db });

  // Empate por data mantém a ordem de entrada e eventos sem data vão para o fim.
  assert.deepEqual(
    events.map((event) => event.id),
    [
      "maintenance:mnt-a",
      "maintenance:mnt-b",
      "maintenance:mnt-c",
      "inspection:insp-sem-data",
    ],
  );

  assert.equal(events[2].occurredAt, "");
  assert.equal(events[3].occurredAt, "");
});
