import prisma from "../lib/prisma.js";
import { isNonEmptyString } from "../lib/validation.js";
import { findServiceProvider } from "./providerService.js";
import { getVesselById } from "./vesselService.js";
import {
  buildVesselLinkedScopeFilter,
  canManageMaintenance,
} from "./accessScopeService.js";

const maintenanceInclude = {
  review: true,
  providerParty: {
    include: {
      user: true,
    },
  },
};

export const toMaintenanceView = (record) => {
  const { providerParty, review, ...maintenance } = record;

  return {
    ...maintenance,
    providerPartyId: record.providerPartyId || null,
    providerName: providerParty?.user?.name || null,
    review: review ? { id: review.id, status: review.status } : null,
  };
};

export const createMaintenance = async (scope, maintenanceData, db = prisma) => {
  const vessel = await getVesselById(scope, maintenanceData.vesselId, db);

  if (!vessel) {
    return null;
  }

  return db.maintenance.create({
    data: {
      vesselId: maintenanceData.vesselId,
      title: maintenanceData.title,
      description: maintenanceData.description,
      type: maintenanceData.type,
      date: maintenanceData.date,
      status: maintenanceData.status,
      providerPartyId: maintenanceData.providerPartyId || null,
    },
  });
};

export const getMaintenances = async (scope, db = prisma) => {
  return db.maintenance.findMany({
    where: buildVesselLinkedScopeFilter(scope),
    include: maintenanceInclude,
  });
};

export const getMaintenanceById = async (id, db = prisma) => {
  return db.maintenance.findUnique({
    where: {
      id,
    },
    include: maintenanceInclude,
  });
};

export const getMaintenancesByVesselId = async (scope, vesselId, db = prisma) => {
  const vessel = await getVesselById(scope, vesselId, db);

  if (!vessel) {
    return null;
  }

  return db.maintenance.findMany({
    where: {
      vesselId,
    },
    include: maintenanceInclude,
  });
};

export const updateMaintenance = async (scope, id, patch, db = prisma) => {
  const maintenance = await db.maintenance.findUnique({
    where: { id },
    include: { vessel: true, review: true },
  });

  if (!maintenance) {
    return { status: "not-found" };
  }

  const vessel = await getVesselById(scope, maintenance.vesselId, db);

  if (!vessel) {
    return { status: "not-found" };
  }

  if (!canManageMaintenance(scope, maintenance.vessel)) {
    return { status: "forbidden" };
  }

  if (maintenance.review && ("status" in patch || "providerPartyId" in patch)) {
    return { status: "reviewed" };
  }

  if ("providerPartyId" in patch) {
    const provider = isNonEmptyString(patch.providerPartyId, 100)
      ? await findServiceProvider(patch.providerPartyId, db)
      : null;

    if (!provider) {
      return { status: "invalid-provider" };
    }
  }

  const updated = await db.maintenance.update({ where: { id }, data: patch });

  return { status: "ok", maintenance: updated };
};
