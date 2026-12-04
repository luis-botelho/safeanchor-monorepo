import prisma from "../lib/prisma.js";
import { canManageMaintenance } from "./accessScopeService.js";
import { displayAuthor, findServiceProvider } from "./providerService.js";
import { getVesselById } from "./vesselService.js";

export const COMPLETED_STATUSES = ["COMPLETED", "Concluída"];

function invalid(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export function parseReviewInput(body = {}) {
  if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    throw invalid("Nota deve ser um inteiro entre 1 e 5.");
  }

  if (
    body.comment !== undefined &&
    body.comment !== null &&
    typeof body.comment !== "string"
  ) {
    throw invalid("Comentário inválido.");
  }

  const comment = typeof body.comment === "string" ? body.comment.trim() : "";

  if (comment.length > 1000) {
    throw invalid("Comentário deve ter até 1000 caracteres.");
  }

  return { rating: body.rating, comment: comment || null };
}

export async function createMaintenanceReview(
  scope,
  maintenanceId,
  body,
  db = prisma,
) {
  const maintenance = await db.maintenance.findUnique({
    where: { id: maintenanceId },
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

  const existing = await db.review.findUnique({ where: { maintenanceId } });

  if (existing) {
    return { status: "duplicate" };
  }

  if (!COMPLETED_STATUSES.includes(maintenance.status)) {
    return { status: "not-completed" };
  }

  const provider = maintenance.providerPartyId
    ? await findServiceProvider(maintenance.providerPartyId, db)
    : null;

  if (!provider) {
    return { status: "no-provider" };
  }

  if (maintenance.providerPartyId === scope.partyId) {
    return { status: "self-provider" };
  }

  let input;

  try {
    input = parseReviewInput(body);
  } catch (error) {
    if (error.status === 400) {
      return { status: "invalid-input" };
    }

    throw error;
  }

  try {
    const review = await db.review.create({
      data: {
        authorPartyId: scope.partyId,
        providerPartyId: maintenance.providerPartyId,
        vesselId: maintenance.vesselId,
        maintenanceId: maintenance.id,
        rating: input.rating,
        comment: input.comment,
        status: "PUBLISHED",
        createdAt: new Date().toISOString(),
      },
    });

    return { status: "ok", review };
  } catch (error) {
    if (error?.code === "P2002") {
      return { status: "duplicate" };
    }

    throw error;
  }
}

export async function getProviderReputation(partyId, viewerPartyId, db = prisma) {
  const records = await db.review.findMany({
    where: { providerPartyId: partyId, status: "PUBLISHED" },
    include: {
      authorParty: { select: { user: { select: { name: true } } } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  const reviews = records.map((review) => ({
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    authorLabel: displayAuthor(review.authorParty?.user?.name),
    isOwn: review.authorPartyId === viewerPartyId,
  }));

  const count = reviews.length;
  const average =
    count === 0
      ? null
      : Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / count) * 10) / 10;

  return { average, count, reviews };
}
