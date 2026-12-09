import assert from "node:assert/strict";
import test from "node:test";

import {
  canCompleteMaintenance,
  canReportReview,
  canReviewMaintenance,
  reviewSummary,
} from "../src/services/maintenanceReviewRules.js";

test("canReviewMaintenance permite apenas concluida com prestador e sem review", () => {
  assert.equal(
    canReviewMaintenance({ status: "COMPLETED", providerPartyId: "p1", review: null }),
    true,
  );
  assert.equal(
    canReviewMaintenance({ status: "Concluída", providerPartyId: "p1", review: null }),
    true,
  );
  assert.equal(
    canReviewMaintenance({ status: "SCHEDULED", providerPartyId: "p1", review: null }),
    false,
  );
  assert.equal(
    canReviewMaintenance({ status: "COMPLETED", providerPartyId: null, review: null }),
    false,
  );
  assert.equal(
    canReviewMaintenance({
      status: "COMPLETED",
      providerPartyId: "p1",
      review: { id: "r1" },
    }),
    false,
  );
});

test("canCompleteMaintenance bloqueia concluida, cancelada e avaliada", () => {
  assert.equal(canCompleteMaintenance({ status: "SCHEDULED", review: null }), true);
  assert.equal(canCompleteMaintenance({ status: "COMPLETED", review: null }), false);
  assert.equal(canCompleteMaintenance({ status: "Concluída", review: null }), false);
  assert.equal(canCompleteMaintenance({ status: "CANCELLED", review: null }), false);
  assert.equal(canCompleteMaintenance({ status: "Cancelada", review: null }), false);
  assert.equal(
    canCompleteMaintenance({ status: "SCHEDULED", review: { id: "r1" } }),
    false,
  );
});

test("reviewSummary retorna vazio e media arredondada", () => {
  assert.deepEqual(reviewSummary([]), { average: null, count: 0 });
  assert.deepEqual(
    reviewSummary([{ rating: 5 }, { rating: 4 }, { rating: 4 }]),
    { average: 4.3, count: 3 },
  );
});

test("canReportReview bloqueia autor e prestador", () => {
  assert.equal(
    canReportReview({ isOwn: false }, "viewer-1", "provider-1"),
    true,
  );
  assert.equal(
    canReportReview({ isOwn: true }, "viewer-1", "provider-1"),
    false,
  );
  assert.equal(
    canReportReview({ isOwn: false }, "provider-1", "provider-1"),
    false,
  );
});
