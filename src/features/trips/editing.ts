"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { tripDraftSchema, tripDraftToData, type TripDraft } from "./trip";

const NOT_ADMIN = "Apenas administradoras podem editar esta viagem.";

export async function saveTripChanges(tripId: string, draft: TripDraft): Promise<ActionState> {
  const parsed = tripDraftSchema.safeParse(draft);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  try {
    const actor = await requireTripAdmin(tripId);
    // The membership filter re-checks admin rights in the same statement.
    const updated = await prisma.trip.updateMany({
      where: { id: tripId, memberships: { some: { userId: actor.userId, role: "ADMIN" } } },
      data: tripDraftToData(parsed.data),
    });
    if (updated.count === 0) return { error: NOT_ADMIN };
  } catch (error) {
    logUnexpectedError("trips.saveTripChanges", error);
    return { error: error instanceof ExpectedError ? NOT_ADMIN : "Não foi possível atualizar a viagem. Tente novamente." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/trips/${tripId}/overview`);
  return { error: "", success: true };
}
