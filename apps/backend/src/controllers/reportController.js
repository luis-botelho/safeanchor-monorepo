import { createReport } from "../services/reportService.js";

const ERROR_RESPONSES = {
  "invalid-input": [400, "Motivo inválido."],
  "not-found": [404, "Avaliação não encontrada."],
  self: [403, "Você não pode denunciar esta avaliação."],
  duplicate: [409, "Avaliação já denunciada."],
};

export async function reportReview(request, response) {
  const result = await createReport(
    {
      reviewId: request.params.id,
      reporterPartyId: request.user.partyId,
      reason: request.body?.reason,
    },
    request.app.locals.prisma,
  );

  if (result.status === "ok") {
    const { id, reviewId, reason, createdAt, resolvedAt } = result.report;

    return response.status(201).json({ id, reviewId, reason, createdAt, resolvedAt });
  }

  const [status, message] = ERROR_RESPONSES[result.status];

  return response.status(status).json({ message });
}
