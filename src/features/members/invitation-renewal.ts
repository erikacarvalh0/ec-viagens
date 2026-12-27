import { ExpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { newInvitationToken } from "./invitation-link";
import { INVITATION_LIFETIME_MS, requireInvitingAdmin } from "./invitation-rules";

export async function renewInvitation(tripId: string, invitationId: string): Promise<string> {
  await requireInvitingAdmin(tripId);
  const now = new Date();
  return prisma.$transaction(async (transaction) => {
    const invitation = await transaction.invitation.findFirst({
      where: { id: invitationId, tripId, status: "PENDING", expiresAt: { lte: now } },
    });
    if (!invitation || invitation.expiresAt > now) throw new ExpectedError("No expired invitation found.");

    const claimed = await transaction.invitation.updateMany({
      where: { id: invitationId, tripId, status: "PENDING", expiresAt: { lte: now } },
      data: { status: "EXPIRED" },
    });
    if (claimed.count !== 1) throw new ExpectedError("No expired invitation found.");

    const { token, tokenHash, tokenCiphertext } = newInvitationToken();
    await transaction.invitation.create({
      data: {
        tripId,
        tokenHash,
        tokenCiphertext,
        expiresAt: new Date(now.getTime() + INVITATION_LIFETIME_MS),
      },
    });
    return token;
  });
}
