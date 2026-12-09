import { apiFetch } from "./api.js";

export function getProviderReviews(partyId) {
  return apiFetch(`/providers/${encodeURIComponent(partyId)}/reviews`);
}

export function submitReview(maintenanceId, { rating, comment }) {
  return apiFetch(`/maintenances/${encodeURIComponent(maintenanceId)}/reviews`, {
    method: "POST",
    body: JSON.stringify({ rating, comment }),
  });
}

export function submitReport(reviewId, reason) {
  return apiFetch(`/reviews/${encodeURIComponent(reviewId)}/reports`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
