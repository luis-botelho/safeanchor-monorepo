import prisma from "../lib/prisma.js";

export async function findServiceProvider(partyId, db = prisma) {
  const user = await db.user.findUnique({
    where: { partyId },
    select: { partyId: true, name: true, persona: true },
  });

  return user?.persona === "SERVICE_PROVIDER" ? user : null;
}

export async function listServiceProviders(db = prisma) {
  const providers = await db.user.findMany({
    where: { persona: "SERVICE_PROVIDER" },
    select: { partyId: true, name: true },
    orderBy: { name: "asc" },
  });

  return providers.map(({ partyId, name }) => ({ id: partyId, name }));
}

export function displayAuthor(name) {
  const tokens = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return "Usuário";
  if (tokens.length === 1) return tokens[0];

  return `${tokens[0]} ${tokens[1][0]}.`;
}
