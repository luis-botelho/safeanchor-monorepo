import prisma from "../lib/prisma.js";

export const isAdmin = (user) => user?.role === "ADMIN";

export const getAccessScope = async (user, db = prisma) => {
  if (isAdmin(user)) {
    return {
      isAdmin: true,
      partyId: user.partyId,
      partyIds: null,
    };
  }

  const memberships = await db.membership.findMany({
    where: {
      userId: user.userId,
    },

    include: {
      organization: {
        select: {
          partyId: true,
        },
      },
    },
  });

  const organizationPartyIds = memberships.map(
    (membership) => membership.organization.partyId,
  );

  return {
    isAdmin: false,
    partyId: user.partyId,
    partyIds: [user.partyId, ...organizationPartyIds],
  };
};

export const buildVesselScopeFilter = (scope) => {
  if (scope.isAdmin) {
    return {};
  }

  return {
    ownerPartyId: {
      in: scope.partyIds,
    },
  };
};

export const buildVesselLinkedScopeFilter = (scope) => {
  if (scope.isAdmin) {
    return {};
  }

  return {
    vessel: {
      ownerPartyId: {
        in: scope.partyIds,
      },
    },
  };
};

export const canManageMaintenance = (scope, vessel) => {
  if (!vessel?.ownerPartyId) {
    return false;
  }

  return scope.isAdmin
    ? vessel.ownerPartyId === scope.partyId
    : scope.partyIds.includes(vessel.ownerPartyId);
};

export const resolveOwnerPartyId = (scope, requestedPartyId) => {
  if (!requestedPartyId) {
    return scope.partyId;
  }

  if (scope.isAdmin || scope.partyIds.includes(requestedPartyId)) {
    return requestedPartyId;
  }

  return null;
};