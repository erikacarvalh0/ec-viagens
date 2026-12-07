import { requireVerifiedEmail } from "@/features/auth/verified-email";
import { ExpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

import { ArchivedTripError } from "./errors";
import { hashToken, newInvitationToken } from "./invitation-link";
import { requireTripAdmin } from "./permissions";

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export async function createInvitation(tripId: string, options?: { shared: boolean; maxUses: number | null; expiresAt: Date }) {
  const membership = await requireTripAdmin(tripId);
  if (membership.trip?.archivedAt) {
    throw new ArchivedTripError("Archived trips cannot accept new invitations.");
  }

  const { token, tokenHash, tokenCiphertext } = newInvitationToken();
  const expiresAt = options?.expiresAt ?? new Date(Date.now() + INVITATION_LIFETIME_MS);

  await prisma.invitation.create({
    data: {
      tripId,
      tokenHash,
      tokenCiphertext,
      expiresAt,
      ...(options ? { shared: options.shared, maxUses: options.maxUses } : {}),
    },
  });

  return token;
}

export async function getInvitation(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  return prisma.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { trip: { select: { name: true, archivedAt: true, locationName: true, startsAt: true, endsAt: true } } },
  });
}

export async function acceptInvitation(token: string) {
  const userId = await requireUserId();
  const invitation = await getInvitation(token);

  if (
    !invitation ||
    invitation.status !== "PENDING" ||
    invitation.expiresAt <= new Date()
  ) {
    throw new ExpectedError("This invitation is invalid or expired.");
  }

  if (invitation.trip?.archivedAt) {
    throw new ArchivedTripError("Archived trips cannot accept new invitations.");
  }

  // Only confirmed addresses may join a trip and receive its charges.
  await requireVerifiedEmail(userId);

  await prisma.$transaction(async (transaction) => {
    // An invitation may be read while a trip is still active, then archived
    // before redemption. Check again within the transaction.
    if (transaction.trip) {
      const trip = await transaction.trip.findUnique({
        where: { id: invitation.tripId },
        select: { archivedAt: true },
      });
      if (!trip || trip.archivedAt) {
        throw new ArchivedTripError("Archived trips cannot accept new invitations.");
      }
    }

    if (invitation.shared) {
      // Serialize redemption with revocation and other uses of this link.
      await transaction.$queryRaw`SELECT id FROM "Invitation" WHERE id = ${invitation.id} FOR UPDATE`;
      const current = await transaction.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
      if (current.status !== "PENDING" || current.expiresAt <= new Date()) {
        throw new ExpectedError("This invitation is invalid or expired.");
      }
      const existing = await transaction.tripMember.findUnique({
        where: { tripId_userId: { tripId: invitation.tripId, userId } },
      });
      if (existing) return;
      if (current.maxUses !== null && current.useCount >= current.maxUses) {
        throw new ExpectedError("This invitation has reached its limit.");
      }
      const joined = await transaction.tripMember.createMany({
        data: [{ tripId: invitation.tripId, userId, role: "MEMBER" }],
        skipDuplicates: true,
      });
      if (joined.count === 0) return;
      await transaction.invitationAcceptance.create({ data: { invitationId: invitation.id, userId } });
      const useCount = current.useCount + 1;
      await transaction.invitation.update({
        where: { id: invitation.id },
        data: { useCount, status: current.maxUses !== null && useCount >= current.maxUses ? "ACCEPTED" : "PENDING" },
      });
      return;
    }

    // Someone already in the trip does not use up an individual invitation:
    // it is revoked, so admins see it was not needed and can send a new one.
    const member = await transaction.tripMember.findUnique({
      where: { tripId_userId: { tripId: invitation.tripId, userId } },
      select: { id: true },
    });
    if (member) {
      await transaction.invitation.updateMany({
        where: { id: invitation.id, status: "PENDING" },
        data: { status: "REVOKED" },
      });
      return;
    }

    const claimed = await transaction.invitation.updateMany({
      where: {
        id: invitation.id,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      data: { status: "ACCEPTED", acceptedById: userId },
    });

    if (claimed.count !== 1) {
      throw new ExpectedError("This invitation has already been used.");
    }

    await transaction.tripMember.upsert({
      where: {
        tripId_userId: { tripId: invitation.tripId, userId },
      },
      create: {
        tripId: invitation.tripId,
        userId,
        role: "MEMBER",
      },
      update: {},
    });
  });

  return invitation.tripId;
}
