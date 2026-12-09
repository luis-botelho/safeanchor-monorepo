const COMPLETED_STATUSES = new Set(["COMPLETED", "Concluída"]);
const CANCELLED_STATUSES = new Set(["CANCELLED", "Cancelada"]);

export function canReviewMaintenance(item) {
  return (
    COMPLETED_STATUSES.has(item?.status) &&
    Boolean(item?.providerPartyId) &&
    !item?.review
  );
}

export function canCompleteMaintenance(item) {
  return (
    !COMPLETED_STATUSES.has(item?.status) &&
    !CANCELLED_STATUSES.has(item?.status) &&
    !item?.review
  );
}

export function reviewSummary(reviews) {
  const list = Array.isArray(reviews) ? reviews : [];
  if (list.length === 0) {
    return { average: null, count: 0 };
  }

  const total = list.reduce((sum, review) => sum + Number(review?.rating || 0), 0);
  const average = Math.round((total / list.length) * 10) / 10;
  return { average, count: list.length };
}

export function canReportReview(review, viewerPartyId, providerPartyId) {
  return !review?.isOwn && viewerPartyId !== providerPartyId;
}
