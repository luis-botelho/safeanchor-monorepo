import { getProviderReputation } from "../services/reviewService.js";
import { listServiceProviders } from "../services/providerService.js";

const dbFor = (request) => request.app.locals.prisma;

export async function listProviders(request, response) {
  const providers = await listServiceProviders(dbFor(request));

  return response.status(200).json(providers);
}

export async function providerReviews(request, response) {
  const reputation = await getProviderReputation(
    request.params.partyId,
    request.user.partyId,
    dbFor(request),
  );

  return response.status(200).json(reputation);
}
