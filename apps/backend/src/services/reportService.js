import prisma from "../lib/prisma.js";

export async function createReport(
  { reviewId, reporterPartyId, reason },
  db = prisma,
) {
  const text = typeof reason === "string" ? reason.trim() : "";

  if (!text || text.length > 500) {
    return { status: "invalid-input" };
  }

  const review = await db.review.findUnique({ where: { id: reviewId } });

  if (!review) {
    return { status: "not-found" };
  }

  if (
    reporterPartyId === review.authorPartyId ||
    reporterPartyId === review.providerPartyId
  ) {
    return { status: "self" };
  }

  const existing = await db.report.findUnique({
    where: { reviewId_reporterPartyId: { reviewId, reporterPartyId } },
  });

  if (existing) {
    return { status: "duplicate" };
  }

  try {
    const report = await db.report.create({
      data: {
        reviewId,
        reporterPartyId,
        reason: text,
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      },
    });

    return { status: "ok", report };
  } catch (error) {
    if (error?.code === "P2002") {
      return { status: "duplicate" };
    }

    throw error;
  }
}
