import prisma from "../lib/prisma.js";
import {
  buildVesselLinkedScopeFilter,
  buildVesselScopeFilter,
} from "./accessScopeService.js";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

export function toSortKey(value) {
  const text = String(value || "");
  const brazilian = text.match(/^(\d{2})\/(\d{2})\/(\d{4})/);

  if (brazilian) return `${brazilian[3]}-${brazilian[2]}-${brazilian[1]}`;

  return text.slice(0, 10);
}

function normalizeLimit(value) {
  const parsed = Number.parseInt(value, 10);

  if (Number.isNaN(parsed)) return DEFAULT_LIMIT;

  return Math.min(Math.max(parsed, 1), MAX_LIMIT);
}

export function toActivityEvents({
  maintenances = [],
  inspections = [],
  documents = [],
} = {}) {
  return [
    ...maintenances.map((record) => ({
      id: `maintenance:${record.id}`,
      type: "maintenance",
      title: record.title,
      occurredAt: record.date,
      status: record.status,
      actor: null,
      vesselId: record.vesselId,
      vesselName: record.vessel?.name || "",
      expiresAt: null,
      link: "/maintenance",
    })),
    ...inspections.map((record) => ({
      id: `inspection:${record.id}`,
      type: "inspection",
      title: record.type === "safety" ? "Inspeção de segurança" : "Inspeção",
      occurredAt: record.completedAt || record.scheduledAt || "",
      status: record.status,
      actor: record.inspector,
      vesselId: record.vesselId,
      vesselName: record.vessel?.name || "",
      expiresAt: null,
      link: `/inspections/${record.id}`,
    })),
    ...documents.map((record) => ({
      id: `document:${record.id}`,
      type: "document",
      title: record.name,
      occurredAt: record.validFrom,
      status: null,
      actor: null,
      vesselId: record.vesselId,
      vesselName: record.vessel?.name || "",
      expiresAt: record.expiresAt,
      link: "/documents",
    })),
  ];
}

export async function getScopedVessel(scope, vesselId, db = prisma) {
  return db.vessel.findFirst({
    where: { id: vesselId, ...buildVesselScopeFilter(scope) },
  });
}

export async function getActivity(
  scope,
  { vesselId = null, limit = DEFAULT_LIMIT, db = prisma } = {},
) {
  const where = {
    ...buildVesselLinkedScopeFilter(scope),
    ...(vesselId ? { vesselId } : {}),
  };
  const include = { vessel: { select: { id: true, name: true } } };

  const [maintenances, inspections, documents] = await Promise.all([
    db.maintenance.findMany({ where, include }),
    db.inspection.findMany({ where, include }),
    db.document.findMany({ where, include }),
  ]);

  return toActivityEvents({ maintenances, inspections, documents })
    // Registros sem data ("" ou ausente) caem no fim: "" ordena antes de tudo no desc.
    .sort((a, b) => {
      const keyA = toSortKey(a.occurredAt);
      const keyB = toSortKey(b.occurredAt);

      // Empate explícito em 0: antisimetria exigida pelo sort, sem depender da engine.
      if (keyA === keyB) return 0;

      return keyA < keyB ? 1 : -1;
    })
    .slice(0, normalizeLimit(limit));
}
