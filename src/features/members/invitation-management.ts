"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { requireTripAdmin } from "./permissions";

export async function revokeInvitation(tripId: string, invitationId: string): Promise<ActionState> {
  try {
    await requireTripAdmin(tripId);
    const updated = await prisma.invitation.updateMany({
      where: { id: invitationId, tripId, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    if (updated.count !== 1) return { error: "Este convite não está mais pendente." };
  } catch (error) {
    logUnexpectedError("members.revokeInvitation", error);
    return {
      error: error instanceof ExpectedError
        ? "Apenas administradoras podem revogar convites."
        : "Não foi possível revogar o convite. Tente novamente.",
    };
  }

  revalidatePath("/trips/[tripSlug]/members", "page");
  return { error: "", success: true };
}
