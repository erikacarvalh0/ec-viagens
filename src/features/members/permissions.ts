import { Prisma } from "@prisma/client";
import { notFound } from "next/navigation";

import { ExpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

/** The user's membership in a trip (with the trip), or null when they are not a member. */
export function findTripMembership(tripId: string, userId: string) {
  return prisma.tripMember.findUnique({
    where: { tripId_userId: { tripId, userId } },
    include: { trip: true },
  });
}

/**
 * For trip pages, addressed by slug: the signed-in user's membership with its
 * trip. Renders the trip not-found page when the slug does not exist (e.g. the
 * trip was renamed), the user is not a member, or not an administrator when
 * `adminOnly` is set, so pages do not reveal which trips exist.
 */
export async function getTripMemberBySlugOrNotFound(
  tripSlug: string,
  { adminOnly = false }: { adminOnly?: boolean } = {},
) {
  const userId = await requireUserId();
  const member = await prisma.tripMember.findFirst({
    where: { userId, trip: { slug: tripSlug } },
    include: { trip: true },
  });

  if (!member || (adminOnly && member.role !== "ADMIN")) {
    notFound();
  }

  return member;
}

/** For server actions, which receive the trip ID: throws instead of rendering a page. */
export async function requireTripMember(tripId: string) {
  const userId = await requireUserId();
  const member = await findTripMembership(tripId, userId);

  if (!member) {
    throw new ExpectedError("Trip not found or access denied.");
  }

  return member;
}

export async function requireTripAdmin(tripId: string) {
  const member = await requireTripMember(tripId);

  if (member.role !== "ADMIN") {
    throw new ExpectedError("Administrator permissions required.");
  }

  return member;
}

export async function changeMemberRole(
  tripId: string,
  targetMemberId: string,
  nextRole: "ADMIN" | "MEMBER",
) {
  const actor = await requireTripAdmin(tripId);

  await prisma.$transaction(
    async (transaction) => {
      const target = await transaction.tripMember.findFirst({
        where: { id: targetMemberId, tripId },
      });

      if (!target) {
        throw new ExpectedError("Member not found.");
      }

      // Recheck the actor within the transaction to avoid stale permissions.
      const currentActor = await transaction.tripMember.findUnique({
        where: { id: actor.id },
      });

      if (currentActor?.role !== "ADMIN") {
        throw new ExpectedError("Administrator permissions required.");
      }

      if (target.role === nextRole) {
        return;
      }

      if (target.role === "ADMIN" && nextRole === "MEMBER") {
        const adminCount = await transaction.tripMember.count({
          where: { tripId, role: "ADMIN" },
        });

        if (adminCount <= 1) {
          throw new ExpectedError("A trip must have at least one administrator.");
        }
      }

      await transaction.tripMember.update({
        where: { id: target.id },
        data: { role: nextRole },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
