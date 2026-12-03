import assert from "node:assert/strict";
import test from "node:test";

import { buildActivityItem, formatActivityDate } from "../src/services/activityFormat.js";

test("formata datas sem deslocar data", () => {
  assert.equal(formatActivityDate("2026-08-27"), "27/08/2026");

  const iso = "2026-12-10T10:00:00.000Z";
  const formatted = formatActivityDate(iso);
  const [datePart, timePart] = formatted.split(", ");
  const [day, month, year] = datePart.split("/").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const expected = new Date(iso);
  assert.equal(day, expected.getDate());
  assert.equal(month, expected.getMonth() + 1);
  assert.equal(year, expected.getFullYear());
  assert.equal(hour, expected.getHours());
  assert.equal(minute, expected.getMinutes());

  assert.equal(formatActivityDate("27/07/2026"), "27/07/2026");
  assert.equal(formatActivityDate(""), "");
  assert.equal(formatActivityDate("2026-01-02T"), "02/01/2026");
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

test("atividade sem data não exibe horário", () => {
  const item = buildActivityItem({
    id: "m:1",
    type: "maintenance",
    title: "X",
    status: "",
    vesselName: "",
  });

  assert.equal(item.time, "");
});
