"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const NOT_ADMIN = "Apenas administradoras podem arquivar ou restaurar esta viagem.";

export async function setTripArchived(tripId: string, archived: boolean): Promise<ActionState> {
  if (typeof archived !== "boolean") return { error: "Não foi possível alterar o arquivamento." };
  try {
    const actor = await requireTripAdmin(tripId);
    // The membership filter re-checks admin rights in the same statement.
    const updated = await prisma.trip.updateMany({
      where: { id: tripId, memberships: { some: { userId: actor.userId, role: "ADMIN" } } },
      data: { archivedAt: archived ? new Date() : null },
    });
    if (updated.count === 0) return { error: NOT_ADMIN };
  } catch (error) {
    logUnexpectedError("trips.setTripArchived", error);
    return { error: error instanceof ExpectedError ? NOT_ADMIN : "Não foi possível alterar o arquivamento. Tente novamente." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/trips/[tripSlug]/overview", "page");
  return { error: "", success: true };
}
