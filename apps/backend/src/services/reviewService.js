import prisma from "../lib/prisma.js";
import { displayAuthor } from "./providerService.js";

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
