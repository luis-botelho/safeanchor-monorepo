import { getAccessScope } from "../services/accessScopeService.js";
import { getActivity, getScopedVessel } from "../services/activityService.js";

export async function listActivity(request, response) {
  const db = request.app.locals.prisma;
  const scope = await getAccessScope(request.user, db);
  const events = await getActivity(scope, { limit: request.query.limit, db });

  return response.json(events);
}

export async function listVesselActivity(request, response) {
  const db = request.app.locals.prisma;
  const scope = await getAccessScope(request.user, db);
  const vessel = await getScopedVessel(scope, request.params.id, db);

  if (!vessel) {
    return response.status(404).json({ message: "Vessel not found" });
  }

  const events = await getActivity(scope, {
    vesselId: vessel.id,
    limit: request.query.limit,
    db,
  });

  return response.json(events);
}
