import { hasRequiredStrings, isNonEmptyString } from "../lib/validation.js";
import { getAccessScope } from "../services/accessScopeService.js";
import { findServiceProvider } from "../services/providerService.js";
import {
  getMaintenances,
  createMaintenance,
  getMaintenancesByVesselId,
  toMaintenanceView,
  updateMaintenance,
} from "../services/maintenanceService.js";
import { getDashboardStatistics } from "../services/maintenanceDashboardService.js";

export const getMaintenancesController = async (request, response) => {
  const db = request.app.locals.prisma;
  const scope = await getAccessScope(request.user, db);

  const maintenances = await getMaintenances(scope, db);

  return response.status(200).json(maintenances.map(toMaintenanceView));
};

export const createMaintenanceController = async (request, response) => {
  const body = request.body;
  const db = request.app.locals.prisma;

  if (
    !hasRequiredStrings(
      body,
      ["vesselId", "title", "description", "type", "status"],
      300,
    ) ||
    !hasRequiredStrings(body, ["date"], 40)
  ) {
    return response.status(400).json({
      message: "Vessel, title, description, type, date and status are required",
    });
  }

  if (body.providerPartyId !== undefined) {
    const provider = isNonEmptyString(body.providerPartyId, 100)
      ? await findServiceProvider(body.providerPartyId, db)
      : null;

    if (!provider) {
      return response.status(400).json({ message: "Prestador inválido" });
    }
  }

  const scope = await getAccessScope(request.user, db);

  const maintenance = await createMaintenance(scope, body, db);

  if (!maintenance) {
    return response.status(404).json({
      message: "Vessel not found",
    });
  }

  return response.status(201).json(maintenance);
};

export const updateMaintenanceController = async (request, response) => {
  const body = request.body || {};
  const patch = {};

  if ("status" in body) patch.status = body.status;
  if ("providerPartyId" in body) patch.providerPartyId = body.providerPartyId;

  if (
    Object.keys(patch).length === 0 ||
    ("status" in patch && !isNonEmptyString(patch.status, 300)) ||
    ("providerPartyId" in patch &&
      !isNonEmptyString(patch.providerPartyId, 100))
  ) {
    return response.status(400).json({
      message: "Status or providerPartyId is invalid",
    });
  }

  const db = request.app.locals.prisma;
  const scope = await getAccessScope(request.user, db);

  const result = await updateMaintenance(scope, request.params.id, patch, db);

  if (result.status === "not-found") {
    return response.status(404).json({ message: "Maintenance not found" });
  }

  if (result.status === "forbidden") {
    return response.status(403).json({ message: "Insufficient permissions" });
  }

  if (result.status === "reviewed") {
    return response.status(409).json({ message: "Manutenção já avaliada" });
  }

  if (result.status === "invalid-provider") {
    return response.status(400).json({ message: "Prestador inválido" });
  }

  return response.status(200).json(result.maintenance);
};

export const getMaintenancesByVesselIdController = async (request, response) => {
  const db = request.app.locals.prisma;
  const scope = await getAccessScope(request.user, db);

  const { id } = request.params;

  const maintenances = await getMaintenancesByVesselId(scope, id, db);

  if (!maintenances) {
    return response.status(404).json({
      message: "Vessel not found",
    });
  }

  return response.status(200).json(maintenances.map(toMaintenanceView));
};

export async function getMaintenanceDashboardController(request, response) {
  const scope = await getAccessScope(request.user);

  const dashboard = await getDashboardStatistics(scope);

  return response.json(dashboard);
}
