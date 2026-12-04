import { getAccessScope } from "../services/accessScopeService.js";
import { createMaintenanceReview } from "../services/reviewService.js";

const ERROR_RESPONSES = {
  "not-found": [404, "Maintenance not found"],
  forbidden: [403, "Insufficient permissions"],
  duplicate: [409, "Manutenção já avaliada"],
  "not-completed": [400, "Manutenção não concluída"],
  "no-provider": [400, "Manutenção sem prestador"],
  "self-provider": [400, "Prestador não pode avaliar a própria manutenção"],
  "invalid-input": [400, "Avaliação inválida"],
};

export const createMaintenanceReviewController = async (request, response) => {
  const db = request.app.locals.prisma;
  const scope = await getAccessScope(request.user, db);

  const result = await createMaintenanceReview(
    scope,
    request.params.id,
    request.body || {},
    db,
  );

  if (result.status === "ok") {
    const { id, rating, comment, status, createdAt } = result.review;

    return response.status(201).json({ id, rating, comment, status, createdAt });
  }

  const [status, message] = ERROR_RESPONSES[result.status];

  return response.status(status).json({ message });
};
