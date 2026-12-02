import { apiFetch } from "./api";
import { buildActivityItem } from "./activityFormat";

export async function getActivity() {
  const rows = await apiFetch("/activity");

  return rows.map(buildActivityItem);
}

export async function getVesselActivity(vesselId) {
  const rows = await apiFetch(`/vessels/${encodeURIComponent(vesselId)}/activity`);

  return rows.map(buildActivityItem);
}
